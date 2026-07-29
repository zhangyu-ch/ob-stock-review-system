from __future__ import annotations

import json
from abc import ABC, abstractmethod
from typing import Any, TypeVar

from pydantic import BaseModel

from stock_review_service.ai.skills import SkillDefinition

T = TypeVar("T", bound=BaseModel)


class AIProvider(ABC):
    name: str
    model: str

    @abstractmethod
    def generate_structured(
        self,
        *,
        skill: SkillDefinition,
        payload: dict[str, Any],
        output_model: type[T],
    ) -> T:
        raise NotImplementedError

    def analyze_image_structured(
        self,
        *,
        skill: SkillDefinition,
        image_bytes: bytes,
        mime_type: str,
        context_text: str,
        output_model: type[T],
    ) -> T:
        raise NotImplementedError(f"{self.name} does not support image inputs")


class OpenAIProvider(AIProvider):
    name = "openai"

    def __init__(
        self,
        *,
        model: str,
        api_key: str | None = None,
        base_url: str | None = None,
        reasoning_effort: str | None = None,
    ) -> None:
        from openai import OpenAI

        kwargs: dict[str, Any] = {}
        if api_key:
            kwargs["api_key"] = api_key
        if base_url:
            kwargs["base_url"] = base_url
        self.client = OpenAI(**kwargs)
        self.model = model
        self.reasoning_effort = reasoning_effort

    def generate_structured(
        self,
        *,
        skill: SkillDefinition,
        payload: dict[str, Any],
        output_model: type[T],
    ) -> T:
        user_input = (
            skill.task_prompt.rstrip()
            + "\n\n输入 JSON：\n"
            + json.dumps(payload, ensure_ascii=False, default=str)
        )
        parse_method = getattr(self.client.responses, "parse", None)
        if parse_method is not None:
            kwargs: dict[str, Any] = {
                "model": self.model,
                "instructions": skill.system_prompt,
                "input": user_input,
                "text_format": output_model,
            }
            if self.reasoning_effort:
                kwargs["reasoning"] = {"effort": self.reasoning_effort}
            response = parse_method(**kwargs)
            parsed = getattr(response, "output_parsed", None)
            if parsed is None:
                raise RuntimeError("OpenAI response did not contain output_parsed")
            return parsed

        schema = output_model.model_json_schema()
        kwargs = {
            "model": self.model,
            "instructions": skill.system_prompt,
            "input": user_input,
            "text": {
                "format": {
                    "type": "json_schema",
                    "name": output_model.__name__.lower(),
                    "schema": schema,
                    "strict": True,
                }
            },
        }
        if self.reasoning_effort:
            kwargs["reasoning"] = {"effort": self.reasoning_effort}
        response = self.client.responses.create(**kwargs)
        return output_model.model_validate_json(response.output_text)
    def analyze_image_structured(
        self,
        *,
        skill: SkillDefinition,
        image_bytes: bytes,
        mime_type: str,
        context_text: str,
        output_model: type[T],
    ) -> T:
        import base64

        image_url = f"data:{mime_type};base64,{base64.b64encode(image_bytes).decode('ascii')}"
        content = [
            {"type": "input_text", "text": skill.task_prompt.rstrip() + "\n\n聊天上下文：\n" + context_text},
            {"type": "input_image", "image_url": image_url, "detail": "high"},
        ]
        parse_method = getattr(self.client.responses, "parse", None)
        if parse_method is not None:
            kwargs: dict[str, Any] = {
                "model": self.model,
                "instructions": skill.system_prompt,
                "input": [{"role": "user", "content": content}],
                "text_format": output_model,
            }
            if self.reasoning_effort:
                kwargs["reasoning"] = {"effort": self.reasoning_effort}
            response = parse_method(**kwargs)
            parsed = getattr(response, "output_parsed", None)
            if parsed is None:
                raise RuntimeError("OpenAI image response did not contain output_parsed")
            return parsed
        response = self.client.responses.create(
            model=self.model,
            instructions=skill.system_prompt,
            input=[{"role": "user", "content": content}],
            text={"format": {"type": "json_schema", "name": output_model.__name__.lower(), "schema": output_model.model_json_schema(), "strict": True}},
        )
        return output_model.model_validate_json(response.output_text)
