import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class DeleteUserDto {
  @IsString()
  @IsNotEmpty({ message: 'Enter your password to confirm.' })
  @MaxLength(200)
  password: string;
}
