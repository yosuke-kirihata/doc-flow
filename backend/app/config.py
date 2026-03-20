from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://docflow:docflow_pass@postgres:5432/docflow"
    SECRET_KEY: str = "change_me_in_production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    PDF_OUTPUT_DIR: str = "/tmp/pdfs"
    TEMPLATE_DIR: str = "/app/templates"
    ENV: str = "development"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
