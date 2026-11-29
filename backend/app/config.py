from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    secret_key: str
    token_minutes: int = 60
    admin_email: str
    admin_password: str
    cors_origins: str = "http://localhost:5173"


settings = Settings()
