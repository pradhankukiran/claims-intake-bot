import os
import logging
from typing import Any, Dict, List, Text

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
                return {"policy_number": policy_number}
            else:
                dispatcher.utter_message(
                    text=f"Policy {policy_number} was not found in our system. "
                    "Please check the number and try again."
                )
                return {"policy_number": None}
        except requests.exceptions.RequestException:
            logger.warning("Could not reach Claims Service for policy validation")
            # Allow through if service is unreachable — claim will be validated on submission
            return {"policy_number": policy_number}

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
            return {"claim_type": normalized}

        # Check aliases
        alias = CLAIM_TYPE_ALIASES.get(slot_value.strip().lower())
        if alias:
            return {"claim_type": alias}

        type_list = ", ".join(VALID_CLAIM_TYPES)
        dispatcher.utter_message(
            text=f"'{slot_value}' is not a recognized claim type. "
            f"Please choose from: {type_list}"
        )
        return {"claim_type": None}

    def validate_incident_date(
        self,
        slot_value: Any,
        dispatcher: CollectingDispatcher,
        tracker: Tracker,
        domain: DomainDict,
    ) -> Dict[Text, Any]:
        if not slot_value or not slot_value.strip():
            dispatcher.utter_message(
                text="Please provide the date of the incident (e.g., 2025-03-15)."
            )
            return {"incident_date": None}
        return {"incident_date": slot_value.strip()}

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
        return {"claim_description": slot_value.strip()}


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
                dispatcher.utter_message(
                    text=f"Your claim has been submitted successfully!\n\n"
                    f"Claim Number: **{claim_number}**\n"
                    f"Policy: {policy_number}\n"
                    f"Type: {claim_type}\n"
                    f"Incident Date: {incident_date}\n\n"
                    f"You can track the status of your claim in the "
                    f"Claims Dashboard. Is there anything else I can help with?"
                )
                return [SlotSet("claim_number", claim_number)] + self._clear_slots()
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
