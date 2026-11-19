import { DEFAULT_TEST_DATABASE_URL, resetTestDatabase } from "../support/test-db";

export default async function setup() {
  await resetTestDatabase(process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL);
}
