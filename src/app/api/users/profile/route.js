import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function PATCH(req) {
  try {
    const { error } = await requireRole(["admin"]);
    if (error) return error;

    const { name, phone } = await req.json();

    const user = await prisma.user.update({
      where: { email: session.user.email },
      data: { name, phone },
    });

    return NextResponse.json(user);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
