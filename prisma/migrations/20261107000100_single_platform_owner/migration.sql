-- Va en su propia migración: Postgres no permite usar un valor de enum nuevo
-- en la misma transacción que lo crea.
CREATE UNIQUE INDEX "User_one_platform_owner"
  ON "User" ((1)) WHERE "platformRole" = 'PLATFORM_OWNER';
