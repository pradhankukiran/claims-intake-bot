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


def detect_claim_type(description: str) -> Optional[str]:
    """Analyze description text to auto-detect claim type via keyword matching."""
    desc_lower = description.lower()
    scores: Dict[str, int] = {}

    for claim_type, keywords in CLAIM_TYPE_KEYWORDS.items():
        score = sum(1 for kw in keywords if kw in desc_lower)
        if score > 0:
            scores[claim_type] = score

    if not scores:
        return None

    return max(scores, key=scores.get)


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
