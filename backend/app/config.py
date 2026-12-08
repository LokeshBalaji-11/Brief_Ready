from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    api_title: str = "Brief Ready API"
    allowed_origins: str = "*"
    omniroute_api_key: str = ""
    omniroute_base_url: str = "http://localhost:20128"
    omniroute_model: str = "auto"
    anthropic_api_key: str = ""

    @property
    def resolved_llm_api_key(self) -> str:
        return self.omniroute_api_key.strip() or self.anthropic_api_key.strip()

    @property
    def cors_origins_list(self) -> list[str]:
        if self.allowed_origins == "*":
            return ["*"]
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


def get_settings() -> Settings:
    return Settings()
