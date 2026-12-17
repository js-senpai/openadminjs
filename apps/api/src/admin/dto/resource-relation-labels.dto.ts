import { ArrayMaxSize, ArrayMinSize, IsArray, IsString, Matches, MaxLength, MinLength } from "class-validator";

export class ResourceRelationLabelsDto {
  @IsString()
  @Matches(/^[a-zA-Z_][a-zA-Z0-9_]{0,127}$/)
  field!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(256, { each: true })
  ids!: string[];
}
