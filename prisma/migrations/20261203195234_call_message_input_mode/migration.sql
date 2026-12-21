-- CreateEnum
CREATE TYPE "InputMode" AS ENUM ('text', 'voice');

-- AlterTable
ALTER TABLE "call_messages" ADD COLUMN     "input_mode" "InputMode" NOT NULL DEFAULT 'text';
