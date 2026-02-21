import { IsString, MinLength, IsBoolean, IsOptional } from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @MinLength(1)
  title!: string;

  @IsBoolean()
  @IsOptional()
  done?: boolean;
}