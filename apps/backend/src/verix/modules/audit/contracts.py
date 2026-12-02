from dataclasses import dataclass
from enum import StrEnum


class Category(StrEnum):
    OPERATION = "operation"
    LOGIN = "login"
    SECURITY = "security"


class Outcome(StrEnum):
    SUCCESS = "success"
    FAILURE = "failure"
    DENIED = "denied"


@dataclass(frozen=True, slots=True)
class EventType:
    code: str
    module: str
    category: Category
    resource: str
    fields: frozenset[str]


type SnapshotValue = str | int | bool | None | list[str]
type Snapshot = dict[str, SnapshotValue]
