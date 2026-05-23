import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSessionPairingFields1779235300000 implements MigrationInterface {
  name = 'AddSessionPairingFields1779235300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';

    // 1. authMethod
    if (isPostgres) {
      await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "authMethod" varchar(20) DEFAULT 'qr'`);
    } else {
      try {
        await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "authMethod" varchar(20) DEFAULT 'qr'`);
      } catch (err) {
        // Column may already exist
      }
    }

    // 2. phoneNumber
    if (isPostgres) {
      await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "phoneNumber" varchar(30)`);
    } else {
      try {
        await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "phoneNumber" varchar(30)`);
      } catch (err) {
        // Column may already exist
      }
    }

    // 3. pairingCode
    if (isPostgres) {
      await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "pairingCode" varchar(20)`);
    } else {
      try {
        await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "pairingCode" varchar(20)`);
      } catch (err) {
        // Column may already exist
      }
    }

    // 4. pairingCodeExpiresAt
    if (isPostgres) {
      await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "pairingCodeExpiresAt" timestamp`);
    } else {
      try {
        await queryRunner.query(`ALTER TABLE "sessions" ADD COLUMN "pairingCodeExpiresAt" datetime`);
      } catch (err) {
        // Column may already exist
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';

    if (isPostgres) {
      await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "pairingCodeExpiresAt"`);
      await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "pairingCode"`);
      await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "phoneNumber"`);
      await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "authMethod"`);
    } else {
      // SQLite does not support DROP COLUMN easily in older versions, so we can ignore or do best effort
      try {
        await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "pairingCodeExpiresAt"`);
      } catch {}
      try {
        await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "pairingCode"`);
      } catch {}
      try {
        await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "phoneNumber"`);
      } catch {}
      try {
        await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "authMethod"`);
      } catch {}
    }
  }
}
