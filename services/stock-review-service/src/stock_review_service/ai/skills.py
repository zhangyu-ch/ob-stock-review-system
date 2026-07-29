from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import yaml


@dataclass(frozen=True, slots=True)
class SkillDefinition:
    name: str
    version: str
    description: str
    system_prompt: str
    task_prompt: str
    root: Path


class SkillRegistry:
    def __init__(self, root: Path) -> None:
        self.root = root

    def load(self, name: str) -> SkillDefinition:
        skill_root = self.root / name
        manifest_path = skill_root / "skill.yaml"
        if not manifest_path.exists():
            raise FileNotFoundError(f"Skill manifest not found: {manifest_path}")
        manifest = yaml.safe_load(manifest_path.read_text(encoding="utf-8")) or {}
        system_path = skill_root / manifest.get("system_prompt", "SKILL.md")
        task_path = skill_root / manifest.get("task_prompt", "prompt.md")
        return SkillDefinition(
            name=manifest.get("name", name),
            version=str(manifest.get("version", "0")),
            description=str(manifest.get("description", "")),
            system_prompt=system_path.read_text(encoding="utf-8"),
            task_prompt=task_path.read_text(encoding="utf-8"),
            root=skill_root,
        )

    def list(self) -> list[str]:
        return sorted(
            path.name for path in self.root.iterdir() if path.is_dir() and (path / "skill.yaml").exists()
        )
