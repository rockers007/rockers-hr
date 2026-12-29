import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsNumber,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class LeaveBalanceItemDto {
  @IsUUID()
  leave_type_id: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(365)
  total_days: number;
}

export class UpdateLeaveBalancesDto {
  @IsInt()
  @Min(2000)
  @Max(2100)
  year: number;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => LeaveBalanceItemDto)
  balances: LeaveBalanceItemDto[];
}
