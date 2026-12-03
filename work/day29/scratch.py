import json
from pydantic import BaseModel

class DepositArgs(BaseModel):
    monthly_rent: float
    has_pet: bool = False

print(json.dumps({"name": "deposit",
                  "description": "Security deposit for a yearly rental: 2 months, +0.5 month with a pet.",
                  "input_schema": DepositArgs.model_json_schema()}, indent=1))
