/** True when the error is a Prisma error with the given code, such as P2002. */
export function isPrismaCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}
