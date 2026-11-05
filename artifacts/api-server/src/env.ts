import dotenv from "dotenv";
import path from "node:path";

// Load the project-root .env for local development. Hosting providers set real
// environment variables, which are never overridden by this file.
dotenv.config({ path: path.resolve(process.cwd(), "../../.env"), quiet: true });
dotenv.config({ quiet: true });
