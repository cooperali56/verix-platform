"""Verify the project API through the disposable stack's HTTP gateway."""

import asyncio
import os
from hashlib import sha256
from secrets import token_hex, token_urlsafe
from uuid import UUID, uuid4

from httpx import AsyncClient, Response


def expect(result: Response, status: int) -> Response:
    assert result.status_code == status, (
        result.request.method,
        result.request.url.path,
        status,
        result.status_code,
    )
    return result


async def main() -> None:
    origin = os.environ["VERIX_AUTH_ORIGIN"]
    csrf = {"Origin": origin, "X-Verix-CSRF": "1"}
    suffix = token_hex(4)
    async with AsyncClient(base_url=os.environ["VERIX_PROJECT_PROBE_URL"]) as client:

        async def login(username: str, password: str) -> dict[str, str]:
            result = expect(
                await client.post(
                    "identity/login",
                    headers=csrf,
                    json={"username": username, "password": password},
                ),
                200,
            )
            client.cookies.clear()
            return {"Authorization": f"Bearer {result.json()['access_token']}"}

        async def create_user(label: str) -> tuple[str, dict[str, str]]:
            username = f"project-{label}-{suffix}"
            code, password = token_hex(32), token_urlsafe(24)
            user = expect(
                await client.post(
                    "identity/users",
                    headers=admin,
                    json={
                        "username": username,
                        "digest": sha256(code.encode()).hexdigest(),
                    },
                ),
                201,
            ).json()
            expect(
                await client.post(
                    "identity/recover",
                    headers=csrf,
                    json={"username": username, "code": code, "new_password": password},
                ),
                204,
            )
            return user["id"], await login(username, password)

        async def create_project(headers: dict[str, str], name: str) -> dict[str, str]:
            result = expect(
                await client.post("projects", headers=headers, json={"name": f" {name} "}),
                201,
            ).json()
            assert result["name"] == name
            assert UUID(result["id"]).version == 7
            assert result["business_number"].startswith("PRJ-")
            return result

        admin = await login("rbac-chromium", os.environ["VERIX_E2E_PASSWORD"])
        expect(await client.get("projects"), 401)
        owner_id, owner = await create_user("owner")
        peer_id, peer = await create_user("peer")
        expect(await client.get("projects", headers=owner), 403)

        role = expect(
            await client.post(
                "identity/roles",
                headers=admin,
                json={
                    "name": f"Project probe {suffix}",
                    "permissions": ["project:read"],
                },
            ),
            201,
        ).json()
        for member_id in (owner_id, peer_id):
            expect(
                await client.put(
                    f"identity/members/{member_id}/roles",
                    headers=admin,
                    json={"roles": [role["id"]]},
                ),
                204,
            )
        assert expect(await client.get("projects", headers=owner), 200).json() == []
        expect(
            await client.post("projects", headers=owner, json={"name": "Read only"}),
            403,
        )
        expect(
            await client.put(
                f"identity/roles/{role['id']}",
                headers=admin,
                json={
                    "name": role["name"],
                    "permissions": ["project:read", "project:create"],
                },
            ),
            200,
        )

        first, second = await asyncio.gather(
            create_project(owner, "Project owner fixture"),
            create_project(peer, "Project peer fixture"),
        )
        assert first["business_number"] != second["business_number"]
        assert expect(await client.get("projects", headers=owner), 200).json() == [first]
        assert expect(await client.get("projects", headers=peer), 200).json() == [second]
        first_path = f"projects/{first['id']}"
        assert expect(await client.get(first_path, headers=owner), 200).json() == first
        assert expect(await client.get(first_path, headers=admin), 200).json() == first
        foreign = expect(await client.get(first_path, headers=peer), 404)
        missing = expect(await client.get(f"projects/{uuid4()}", headers=peer), 404)
        assert foreign.json().get("code") == missing.json().get("code") == "not_found"
        expect(await client.get("projects/invalid-id", headers=peer), 422)
        expect(await client.post("projects", headers=owner, json={"name": " "}), 422)
        expect(
            await client.put(
                f"identity/members/{owner_id}/roles", headers=admin, json={"roles": []}
            ),
            204,
        )
        expect(await client.get(first_path, headers=owner), 403)
        events = expect(
            await client.get(
                "audit/events",
                headers=admin,
                params={
                    "actor_id": owner_id,
                    "action": "project.create",
                    "outcome": "success",
                },
            ),
            200,
        ).json()["items"]
        assert len(events) == 1 and events[0]["resource_id"] == first["id"]
        assert events[0]["after"] == {"business_number": first["business_number"]}
        denied = expect(
            await client.get(
                "audit/events",
                headers=admin,
                params={"actor_id": peer_id, "action": "project.access", "limit": 10},
            ),
            200,
        ).json()["items"]
        assert sum(event["status_code"] == 404 for event in denied) >= 2
        print(
            "Projects integration passed: real HTTP, create/list/read, UUIDv7, unique numbering, "
            "role changes, scoped access, invalid IDs, audit and superadmin access."
        )


asyncio.run(main())
