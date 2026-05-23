import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn, Matches } from 'class-validator';

export class StartSessionDto {
  @ApiPropertyOptional({
    description: 'WhatsApp login method: qr or phone',
    enum: ['qr', 'phone'],
    example: 'qr',
  })
  @IsOptional()
  @IsIn(['qr', 'phone'])
  authMethod?: 'qr' | 'phone';

  @ApiPropertyOptional({
    description: 'Phone number in international format without + sign (required if authMethod is phone)',
    example: '919990165534',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{8,15}$/, {
    message: 'Phone number must be digits only (between 8 and 15 digits) and without any symbols or leading + sign',
  })
  phoneNumber?: string;
}
