import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import {
  ApiCookieAuth,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from "@nestjs/swagger";
import { Matches } from "class-validator";
import type { Request } from "express";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { KeyMomentsService } from "./key-moments.service";

type AuthRequest = Request & { user: AuthenticatedUser };

export class SeenMomentDto {
  @ApiProperty({ example: "year:123e4567-e89b-42d3-a456-426614174000" })
  @Matches(
    /^(promotion|progress|grades|year):[0-9a-f-]{36}(:[A-Z0-9]{1,12})?$/,
    {
      message: "El momento indicado no es válido.",
    },
  )
  key: string;
}

/** Cada quien ve solo lo suyo: depende de su rol y su cuenta, sin permisos aparte. */
@ApiTags("Momentos clave")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"))
@Controller("key-moments")
export class KeyMomentsController {
  constructor(private readonly service: KeyMomentsService) {}

  @Get()
  @ApiOperation({ summary: "Logros recientes que la persona todavía no vio" })
  pending(@Req() req: AuthRequest) {
    return this.service.pending(req.user);
  }

  @Post("seen")
  @ApiOperation({
    summary: "Marca un momento como visto: no se vuelve a mostrar",
  })
  seen(@Body() { key }: SeenMomentDto, @Req() req: AuthRequest) {
    return this.service.markSeen(req.user.userId, key);
  }
}
