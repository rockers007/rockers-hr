import { MigrationInterface, QueryRunner } from 'typeorm';

const PREVIOUS_CONTEXTS = [
  'profile_photo',
  'resume',
  'leave_doc',
  'user_document',
];

async function setContexts(queryRunner: QueryRunner, contexts: string[]) {
  const list = contexts.map((c) => `'${c}'`).join(', ');
  await queryRunner.query(
    `ALTER TABLE "master_file_types" DROP CONSTRAINT IF EXISTS "master_file_types_context_check"`,
  );
  await queryRunner.query(
    `ALTER TABLE "master_file_types" ADD CONSTRAINT "master_file_types_context_check" CHECK (context IN (${list}))`,
  );
}

/**
 * Daily attendance imported from the biometric "Daily Presentism Report".
 * One row per employee per date; re-importing a date updates the row.
 */
export class AttendanceRecords1712000000110 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attendance_records" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "emp_code" VARCHAR(30) NOT NULL,
        "attendance_date" DATE NOT NULL,
        "work_minutes" INTEGER NOT NULL CHECK ("work_minutes" >= 0),
        "break_minutes" INTEGER NOT NULL CHECK ("break_minutes" >= 0),
        "break_count" INTEGER NOT NULL CHECK ("break_count" >= 0),
        "punches" JSONB NOT NULL DEFAULT '[]',
        "source_file" TEXT,
        "imported_by" UUID,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "uq_attendance_user_date" UNIQUE ("user_id", "attendance_date")
      )
    `);
    // The API connects as the table owner and bypasses RLS. This keeps
    // Supabase's auto-generated REST API from exposing the table.
    await queryRunner.query(
      `ALTER TABLE "attendance_records" ENABLE ROW LEVEL SECURITY`,
    );
    // Upload rules live in master data so admins can change them.
    await setContexts(queryRunner, [...PREVIOUS_CONTEXTS, 'attendance_import']);
    await queryRunner.query(`
      INSERT INTO "master_file_types" ("mime_type", "extension", "max_size_mb", "context")
      SELECT 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
             '.xlsx', 5, 'attendance_import'
      WHERE NOT EXISTS (
        SELECT 1 FROM "master_file_types" WHERE "context" = 'attendance_import'
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "attendance_records"`);
    await queryRunner.query(
      `DELETE FROM "master_file_types" WHERE "context" = 'attendance_import'`,
    );
    await setContexts(queryRunner, PREVIOUS_CONTEXTS);
  }
}
