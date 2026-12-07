import { copyFile, access } from "node:fs/promises";

try {
  await access(".env");
} catch {
  await copyFile(".env.example", ".env");
  console.log("Created .env from .env.example. Review it before configuring external services.");
}
