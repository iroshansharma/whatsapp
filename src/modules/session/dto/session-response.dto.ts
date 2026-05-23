import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SessionStatus } from '../entities/session.entity';

export class SessionResponseDto {
  @ApiProperty({ example: 'sess_123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: 'my-bot' })
  name: string;

  @ApiProperty({ enum: SessionStatus, example: SessionStatus.READY })
  status: SessionStatus;

  @ApiPropertyOptional({ example: '628123456789' })
  phone?: string | null;

  @ApiPropertyOptional({ example: 'John Doe' })
  pushName?: string | null;

  @ApiPropertyOptional({ example: '2025-02-02T10:00:00Z' })
  connectedAt?: Date | null;

  @ApiPropertyOptional({ example: '2025-02-02T10:30:00Z' })
  lastActive?: Date | null;

  @ApiProperty({ example: '2025-02-02T09:00:00Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-02-02T10:00:00Z' })
  updatedAt: Date;

  @ApiPropertyOptional({ enum: ['qr', 'phone'], example: 'qr' })
  authMethod?: 'qr' | 'phone';

  @ApiPropertyOptional({ example: '919990165534' })
  phoneNumber?: string | null;

  @ApiPropertyOptional({ example: 'ABCDE123' })
  pairingCode?: string | null;

  @ApiPropertyOptional({ example: '2025-02-02T10:05:00Z' })
  pairingCodeExpiresAt?: Date | null;
}

export class QRCodeResponseDto {
  @ApiProperty({
    description: 'QR code as data URL',
    example: 'data:image/png;base64,...',
  })
  qrCode: string;

  @ApiProperty({ enum: SessionStatus, example: SessionStatus.QR_READY })
  status: SessionStatus;
}

export class PairingCodeResponseDto {
  @ApiProperty({ example: 'sess_123e4567-e89b-12d3-a456-426614174000' })
  sessionId: string;

  @ApiProperty({ enum: SessionStatus, example: SessionStatus.PAIRING_CODE_READY })
  status: SessionStatus;

  @ApiProperty({ example: 'ABCDE123' })
  pairingCode: string;

  @ApiProperty({ example: '919990165534' })
  phoneNumber: string;

  @ApiProperty({ example: 'Open WhatsApp on your phone...' })
  instructions: string;
}
