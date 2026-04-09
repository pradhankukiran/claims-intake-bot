import os
import logging
import re
from datetime import date, datetime
from typing import Any, Dict, List, Optional, Text, Tuple

import requests
from rasa_sdk import Action, Tracker
from rasa_sdk.events import SlotSet
from rasa_sdk.executor import CollectingDispatcher
from rasa_sdk.forms import FormValidationAction
from rasa_sdk.types import DomainDict

logger = logging.getLogger(__name__)

CLAIMS_API_URL = os.environ.get("CLAIMS_API_URL", "http://claims-service:8080")

VALID_CLAIM_TYPES = [
    "auto_collision",
    "auto_theft",
    "home_fire",
    "home_water",
    "home_theft",
    "commercial_liability",
    "commercial_property",
]

CLAIM_TYPE_ALIASES = {
    "car accident": "auto_collision",
    "car crash": "auto_collision",
    "fender bender": "auto_collision",
    "stolen car": "auto_theft",
    "vehicle theft": "auto_theft",
    "house fire": "home_fire",
    "water damage": "home_water",
    "flood": "home_water",
    "flooding": "home_water",
    "break in": "home_theft",
    "burglary": "home_theft",
    "robbery": "home_theft",
    "business liability": "commercial_liability",
    "slip and fall": "commercial_liability",
    "commercial property damage": "commercial_property",
    "property damage": "commercial_property",
}

CLAIM_TYPE_KEYWORDS: Dict[str, List[str]] = {
    "auto_collision": [
        "rear-ended", "rear ended", "collision", "accident", "crash",
        "sideswipe", "side-swiped", "fender bender", "pileup", "pile-up",
        "t-boned", "hit a deer", "hail damage", "hit by", "bumper",
        "car was hit", "vehicle damage", "traffic light", "intersection",
        "freeway", "highway",
    ],
    "auto_theft": [
        "stolen car", "vehicle theft", "car stolen", "vehicle stolen",
        "missing car", "car was taken", "carjacked", "carjacking",
    ],
    "home_fire": [
        "fire", "smoke", "burned", "flames", "arson", "cooking fire",
        "lightning struck", "smoke damage", "electrical fire",
    ],
    "home_water": [
        "water", "flood", "pipe", "burst", "flooded", "leak", "frozen pipe",
        "water damage", "plumbing", "basement flooding", "sewer backup",
    ],
    "home_theft": [
        "break-in", "broke into", "broken into", "burglary", "burglar",
        "stolen from home", "home invasion", "robbed", "robbery",
        "stolen electronics", "intruder",
    ],
    "commercial_liability": [
        "slip", "fall", "slipped", "liability", "customer", "injured",
        "slip and fall", "visitor", "premises", "lawsuit",
    ],
    "commercial_property": [
        "property damage", "warehouse", "storefront", "vandal", "vandals",
        "commercial building", "office damage", "graffiti", "broken window",
    ],
}

CLAIM_TYPE_LABELS = {
    "auto_collision": "Auto Collision",
    "auto_theft": "Auto Theft",
    "home_fire": "Home Fire",
    "home_water": "Home Water Damage",
    "home_theft": "Home Theft",
    "commercial_liability": "Commercial Liability",
    "commercial_property": "Commercial Property",
}

CORRECTION_FIELD_MAP = {
    "policy": "policy_number",
    "policy number": "policy_number",
    "policy_number": "policy_number",
    "policy #": "policy_number",
    "date": "incident_date",
    "incident date": "incident_date",
    "incident_date": "incident_date",
    "when it happened": "incident_date",
    "description": "claim_description",
    "claim_description": "claim_description",
    "what happened": "claim_description",
    "details": "claim_description",
    "type": "claim_type",
    "claim type": "claim_type",
    "claim_type": "claim_type",
    "category": "claim_type",
}

FNOL_STEPS = ["policy_number", "incident_date", "claim_description", "claim_type", "confirmation", "submitted"]
FNOL_STEP_LABELS = {
    "policy_number": "Policy Number",
    "incident_date": "Incident Date",
    "claim_description": "Description",
    "claim_type": "Claim Type",
    "confirmation": "Confirmation",
    "submitted": "Submitted",
}


def _fuzzy_contains(text: str, keyword: str, threshold: int = 2) -> bool:
    """Check if keyword appears in text with up to `threshold` character edits.

    Uses a sliding window approach: for each window of len(keyword) ± threshold
    in the text, compute the edit distance. Returns True if any window is
    within the threshold. For short keywords (<=4 chars), requires exact match
    to avoid false positives.
    """
    if keyword in text:
        return True
    if len(keyword) <= 4:
        return False

    kw_len = len(keyword)
    for i in range(len(text) - kw_len + 1):
        window = text[i:i + kw_len]
        dist = _levenshtein(window, keyword)
        if dist <= threshold:
            return True
    return False


def _levenshtein(s1: str, s2: str) -> int:
    """Compute Levenshtein edit distance between two strings."""
    if len(s1) < len(s2):
        return _levenshtein(s2, s1)
    if len(s2) == 0:
        return len(s1)
    prev_row = list(range(len(s2) + 1))
    for i, c1 in enumerate(s1):
        curr_row = [i + 1]
        for j, c2 in enumerate(s2):
            cost = 0 if c1 == c2 else 1
            curr_row.append(min(curr_row[j] + 1, prev_row[j + 1] + 1, prev_row[j] + cost))
        prev_row = curr_row
    return prev_row[-1]


# Weighted keywords: (keyword, weight) — more specific phrases get higher weight
CLAIM_TYPE_WEIGHTED_KEYWORDS: Dict[str, List[Tuple[str, float]]] = {
    "auto_collision": [
        ("rear-ended", 3.0), ("rear ended", 3.0), ("collision", 2.5),
        ("car accident", 3.0), ("vehicle accident", 3.0), ("traffic accident", 2.5),
        ("crash", 2.0), ("fender bender", 3.0), ("sideswipe", 2.5),
        ("side-swiped", 2.5), ("t-boned", 3.0), ("hit a deer", 3.0),
        ("hail damage", 2.0), ("hit by", 1.5), ("bumper", 1.5),
        ("car was hit", 2.5), ("vehicle damage", 1.5), ("traffic light", 1.0),
        ("intersection", 1.0), ("highway", 0.5), ("freeway", 0.5),
        ("pileup", 2.5), ("pile-up", 2.5), ("windshield", 1.5),
        ("dent", 1.0), ("scratched", 1.0), ("taillight", 1.0),
    ],
    "auto_theft": [
        ("stolen car", 4.0), ("car stolen", 4.0), ("vehicle theft", 4.0),
        ("vehicle stolen", 4.0), ("missing car", 3.0), ("car was taken", 3.0),
        ("carjacked", 4.0), ("carjacking", 4.0), ("car disappeared", 3.0),
        ("stolen vehicle", 4.0), ("hotwired", 3.0),
    ],
    "home_fire": [
        ("fire", 2.0), ("smoke damage", 3.0), ("burned", 2.0), ("flames", 2.5),
        ("arson", 3.0), ("cooking fire", 3.5), ("electrical fire", 3.5),
        ("lightning struck", 3.0), ("smoke", 1.5), ("charred", 2.0),
        ("fire department", 2.0), ("fire alarm", 1.5), ("house fire", 4.0),
        ("kitchen fire", 3.5), ("garage fire", 3.5),
    ],
    "home_water": [
        ("water damage", 3.5), ("flood", 2.5), ("pipe burst", 4.0),
        ("burst pipe", 4.0), ("flooded", 2.5), ("leak", 1.5),
        ("frozen pipe", 3.5), ("plumbing", 2.0), ("basement flooding", 4.0),
        ("sewer backup", 3.5), ("water heater", 2.0), ("overflow", 2.0),
        ("mold", 1.0), ("water", 1.0), ("pipe", 1.5),
    ],
    "home_theft": [
        ("break-in", 4.0), ("broke into", 3.5), ("broken into", 3.5),
        ("burglary", 4.0), ("burglar", 3.5), ("stolen from home", 4.0),
        ("home invasion", 4.0), ("robbed", 2.5), ("robbery", 2.5),
        ("stolen electronics", 3.5), ("intruder", 3.0), ("forced entry", 3.5),
        ("ransacked", 3.0), ("window smashed", 2.5),
    ],
    "commercial_liability": [
        ("slip and fall", 4.0), ("slipped and fell", 4.0), ("slip", 1.5),
        ("fall", 1.0), ("slipped", 2.0), ("liability", 2.5),
        ("customer injured", 4.0), ("customer injury", 4.0),
        ("visitor", 1.5), ("premises", 2.0), ("lawsuit", 2.0),
        ("injured on property", 3.5), ("workplace injury", 3.0),
    ],
    "commercial_property": [
        ("property damage", 2.5), ("warehouse", 2.0), ("storefront", 2.5),
        ("vandal", 2.5), ("vandals", 2.5), ("vandalism", 3.0),
        ("commercial building", 3.0), ("office damage", 3.0),
        ("graffiti", 2.5), ("broken window", 2.0), ("storefront damage", 3.5),
        ("sign damage", 2.0), ("equipment damage", 2.0),
    ],
}

# Minimum confidence score to auto-detect (prevents weak matches)
CLAIM_TYPE_CONFIDENCE_THRESHOLD = 2.5


def detect_claim_type(description: str) -> Optional[str]:
    """Analyze description text to auto-detect claim type.

    Uses weighted keyword matching with fuzzy matching for typo tolerance.
    Returns the best matching type only if it exceeds the confidence threshold
    and has sufficient margin over the second-best match.
    """
    desc_lower = description.lower()
    scores: Dict[str, float] = {}

    for claim_type, weighted_keywords in CLAIM_TYPE_WEIGHTED_KEYWORDS.items():
        score = 0.0
        for keyword, weight in weighted_keywords:
            if _fuzzy_contains(desc_lower, keyword):
                score += weight
        if score > 0:
            scores[claim_type] = score

    if not scores:
        return None

    best_type = max(scores, key=scores.get)
    best_score = scores[best_type]

    # Must exceed minimum confidence
    if best_score < CLAIM_TYPE_CONFIDENCE_THRESHOLD:
        return None

    # Must have sufficient margin over second-best to avoid ambiguity
    sorted_scores = sorted(scores.values(), reverse=True)
    if len(sorted_scores) > 1:
        margin = sorted_scores[0] - sorted_scores[1]
        if margin < 1.0:
            return None  # Too ambiguous

    return best_type


def emit_progress(
    dispatcher: CollectingDispatcher,
    tracker: Tracker,
    current_step: str,
) -> None:
    """Emit a progress payload so the frontend can update the step panel."""
    completed = {}
    for step in ["policy_number", "incident_date", "claim_description", "claim_type"]:
        val = tracker.get_slot(step)
        if val:
            completed[step] = val

    dispatcher.utter_message(json_message={
        "type": "progress",
        "data": {
            "steps": FNOL_STEPS,
            "stepLabels": FNOL_STEP_LABELS,
            "currentStep": current_step,
            "completed": completed,
        },
    })


class ValidateFnolForm(FormValidationAction):
    def name(self) -> Text:
        return "validate_fnol_form"

    def validate_policy_number(
        self,
        slot_value: Any,
        dispatcher: CollectingDispatcher,
        tracker: Tracker,
        domain: DomainDict,
    ) -> Dict[Text, Any]:
        if not slot_value or not slot_value.strip():
            dispatcher.utter_message(text="Please provide a valid policy number.")
            return {"policy_number": None}

        policy_number = slot_value.strip().upper()

        try:
            resp = requests.get(
                f"{CLAIMS_API_URL}/api/policies/{policy_number}",
                timeout=5,
            )
            if resp.status_code == 200:
                data = resp.json()
                if not data.get("isActive", True):
                    dispatcher.utter_message(
                        text=f"Policy {policy_number} is no longer active. "
                        "Please contact support for assistance."
                    )
                    return {"policy_number": None}

                # Emit policy info card
                dispatcher.utter_message(json_message={
                    "type": "policy_info",
                    "data": {
                        "policyNumber": policy_number,
                        "holderName": data.get("holderName", ""),
                        "policyType": data.get("policyType", ""),
                        "isActive": data.get("isActive", True),
                    },
                })

                emit_progress(dispatcher, tracker, "incident_date")
                return {"policy_number": policy_number}
            else:
                dispatcher.utter_message(
                    text=f"Policy {policy_number} was not found in our system. "
                    "Please check the number and try again."
                )
                return {"policy_number": None}
        except requests.exceptions.RequestException:
            logger.warning("Could not reach Claims Service for policy validation")
            emit_progress(dispatcher, tracker, "incident_date")
            return {"policy_number": policy_number}

    def validate_incident_date(
        self,
        slot_value: Any,
        dispatcher: CollectingDispatcher,
        tracker: Tracker,
        domain: DomainDict,
    ) -> Dict[Text, Any]:
        if not slot_value or (isinstance(slot_value, str) and not slot_value.strip()):
            dispatcher.utter_message(
                text="Please provide the date of the incident (e.g., 2025-03-15 or 'last Tuesday')."
            )
            return {"incident_date": None}

        parsed_date = self._parse_date(slot_value, tracker)
        if not parsed_date:
            dispatcher.utter_message(
                text="I couldn't understand that date. Please use a format like 2025-03-15, "
                "or say something like 'last Tuesday' or 'March 15th'."
            )
            return {"incident_date": None}

        # Validate date is not in the future
        if parsed_date > date.today():
            dispatcher.utter_message(
                text=f"The date {parsed_date.isoformat()} is in the future. "
                "Please provide the date the incident actually occurred."
            )
            return {"incident_date": None}

        formatted = parsed_date.isoformat()
        dispatcher.utter_message(
            text=f"Got it — incident date recorded as **{formatted}**."
        )
        emit_progress(dispatcher, tracker, "claim_description")
        return {"incident_date": formatted}

    @staticmethod
    def _parse_date(value: Any, tracker: Tracker) -> Optional[date]:
        """Parse date from Duckling entity or raw text."""
        # Check if Duckling extracted a time entity
        for entity in tracker.latest_message.get("entities", []):
            if entity.get("entity") == "time" and entity.get("extractor") == "DucklingEntityExtractor":
                duckling_value = entity.get("value", "")
                try:
                    return datetime.fromisoformat(duckling_value.replace("Z", "+00:00")).date()
                except (ValueError, AttributeError):
                    pass

        # Try parsing common date formats from raw text
        text = str(value).strip()
        for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%m-%d-%Y", "%d/%m/%Y", "%B %d, %Y", "%B %d %Y", "%b %d, %Y", "%b %d %Y"):
            try:
                return datetime.strptime(text, fmt).date()
            except ValueError:
                continue

        # Try extracting YYYY-MM-DD pattern from anywhere in the text
        match = re.search(r"(\d{4}-\d{2}-\d{2})", text)
        if match:
            try:
                return datetime.strptime(match.group(1), "%Y-%m-%d").date()
            except ValueError:
                pass

        return None

    def validate_claim_description(
        self,
        slot_value: Any,
        dispatcher: CollectingDispatcher,
        tracker: Tracker,
        domain: DomainDict,
    ) -> Dict[Text, Any]:
        if not slot_value or len(slot_value.strip()) < 10:
            dispatcher.utter_message(
                text="Please provide a more detailed description "
                "(at least 10 characters)."
            )
            return {"claim_description": None}

        description = slot_value.strip()
        detected_type = detect_claim_type(description)

        if detected_type:
            label = CLAIM_TYPE_LABELS.get(detected_type, detected_type)
            dispatcher.utter_message(
                text=f"Based on your description, I've identified this as a **{label}** claim."
            )
            emit_progress(dispatcher, tracker, "confirmation")
            return {"claim_description": description, "claim_type": detected_type}

        emit_progress(dispatcher, tracker, "claim_type")
        return {"claim_description": description}

    def validate_claim_type(
        self,
        slot_value: Any,
        dispatcher: CollectingDispatcher,
        tracker: Tracker,
        domain: DomainDict,
    ) -> Dict[Text, Any]:
        if not slot_value or not slot_value.strip():
            dispatcher.utter_message(text="Please specify a claim type.")
            return {"claim_type": None}

        normalized = slot_value.strip().lower().replace(" ", "_")

        if normalized in VALID_CLAIM_TYPES:
            emit_progress(dispatcher, tracker, "confirmation")
            return {"claim_type": normalized}

        alias = CLAIM_TYPE_ALIASES.get(slot_value.strip().lower())
        if alias:
            emit_progress(dispatcher, tracker, "confirmation")
            return {"claim_type": alias}

        type_list = ", ".join(VALID_CLAIM_TYPES)
        dispatcher.utter_message(
            text=f"'{slot_value}' is not a recognized claim type. "
            f"Please choose from: {type_list}"
        )
        return {"claim_type": None}


class ActionShowSummary(Action):
    def name(self) -> Text:
        return "action_show_summary"

    def run(
        self,
        dispatcher: CollectingDispatcher,
        tracker: Tracker,
        domain: Dict[Text, Any],
    ) -> List[Dict[Text, Any]]:
        policy_number = tracker.get_slot("policy_number")
        claim_type = tracker.get_slot("claim_type")
        incident_date = tracker.get_slot("incident_date")
        description = tracker.get_slot("claim_description")

        # Emit rich claim summary card
        dispatcher.utter_message(json_message={
            "type": "claim_summary",
            "data": {
                "policyNumber": policy_number,
                "claimType": claim_type,
                "claimTypeLabel": CLAIM_TYPE_LABELS.get(claim_type, claim_type),
                "incidentDate": incident_date,
                "description": description,
            },
        })

        # Confirmation prompt with quick reply buttons
        dispatcher.utter_message(
            text="Does everything look correct?",
            buttons=[
                {"title": "Yes, submit my claim", "payload": "/affirm"},
                {"title": "No, I need to make changes", "payload": "/deny"},
            ],
        )

        emit_progress(dispatcher, tracker, "confirmation")
        return [SlotSet("awaiting_confirmation", True)]


class ActionHandleCorrection(Action):
    def name(self) -> Text:
        return "action_handle_correction"

    def run(
        self,
        dispatcher: CollectingDispatcher,
        tracker: Tracker,
        domain: Dict[Text, Any],
    ) -> List[Dict[Text, Any]]:
        field = tracker.get_slot("correction_field")

        slot_to_reset = CORRECTION_FIELD_MAP.get(
            field.lower().strip() if field else "", None
        )

        if not slot_to_reset:
            dispatcher.utter_message(
                text="I didn't catch which field to change. "
                "You can say: policy number, incident date, description, or claim type."
            )
            return []

        label = FNOL_STEP_LABELS.get(slot_to_reset, slot_to_reset)
        dispatcher.utter_message(text=f"OK, let's update the **{label}**.")

        events: List[Dict[Text, Any]] = [
            SlotSet(slot_to_reset, None),
            SlotSet("awaiting_confirmation", False),
            SlotSet("correction_field", None),
        ]

        # If resetting description, also reset auto-detected claim_type
        if slot_to_reset == "claim_description":
            events.append(SlotSet("claim_type", None))

        return events


class ActionSubmitFnol(Action):
    def name(self) -> Text:
        return "action_submit_fnol"

    def run(
        self,
        dispatcher: CollectingDispatcher,
        tracker: Tracker,
        domain: Dict[Text, Any],
    ) -> List[Dict[Text, Any]]:
        policy_number = tracker.get_slot("policy_number")
        claim_type = tracker.get_slot("claim_type")
        incident_date = tracker.get_slot("incident_date")
        description = tracker.get_slot("claim_description")

        if not all([policy_number, claim_type, incident_date, description]):
            dispatcher.utter_message(
                text="Some required information is missing. "
                "Please try filing the claim again."
            )
            return self._clear_slots()

        payload = {
            "policyNumber": policy_number,
            "claimType": claim_type,
            "description": description,
            "incidentDate": incident_date,
        }

        try:
            resp = requests.post(
                f"{CLAIMS_API_URL}/api/claims",
                json=payload,
                timeout=10,
            )
            if resp.status_code == 201:
                data = resp.json()
                claim_number = data.get("claimNumber", "N/A")

                # Emit rich success card
                dispatcher.utter_message(json_message={
                    "type": "claim_submitted",
                    "data": {
                        "claimNumber": claim_number,
                        "policyNumber": policy_number,
                        "claimType": claim_type,
                        "claimTypeLabel": CLAIM_TYPE_LABELS.get(claim_type, claim_type),
                        "incidentDate": incident_date,
                        "description": description,
                    },
                })

                dispatcher.utter_message(
                    text="Your claim has been submitted! You can track it in the "
                    "Claims Dashboard. Is there anything else I can help with?"
                )

                emit_progress(dispatcher, tracker, "submitted")

                return [
                    SlotSet("claim_number", claim_number),
                    SlotSet("awaiting_confirmation", None),
                ] + self._clear_slots()
            else:
                error_msg = "Unknown error"
                try:
                    error_data = resp.json()
                    error_msg = error_data.get("error", error_msg)
                except Exception:
                    pass
                dispatcher.utter_message(
                    text=f"There was an issue submitting your claim: {error_msg}. "
                    f"Please try again or contact support."
                )
                return self._clear_slots()

        except requests.exceptions.RequestException as e:
            logger.error(f"Error submitting claim: {e}")
            dispatcher.utter_message(
                text="I'm unable to reach the claims system right now. "
                "Please try again in a moment or contact support directly."
            )
            return self._clear_slots()

    @staticmethod
    def _clear_slots() -> List[Dict[Text, Any]]:
        return [
            SlotSet("policy_number", None),
            SlotSet("claim_type", None),
            SlotSet("incident_date", None),
            SlotSet("claim_description", None),
        ]
