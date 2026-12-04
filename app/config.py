"""Application configuration (pydantic-settings, env-driven)."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    env: str = "dev"
    app_name: str = "Shifty"
    app_version: str = "0.1.0"

    # Schedule storage (PocketBase). Credentials live in .env, never in the repo.
    pocketbase_url: str = ""
    pocketbase_identity: str = ""
    pocketbase_password: str = ""
    pocketbase_timeout: float = 10.0

    @property
    def is_prod(self) -> bool:
        return self.env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
