-- Log in with a Shop ID (username) instead of the mobile number.
ALTER TABLE "User" ADD COLUMN "loginId" TEXT;

-- Give every existing account an ID made from its first shop's name (or the person's name),
-- e.g. "Sharma General Store" -> "sharmageneralstore". Duplicates get 2, 3, ...
WITH base AS (
  SELECT u.id, u."createdAt",
    left(regexp_replace(lower(coalesce(
      (SELECT s.name FROM "Shop" s WHERE s."ownerId" = u.id ORDER BY s."createdAt" LIMIT 1),
      u.name)), '[^a-z0-9]+', '', 'g'), 24) AS b
  FROM "User" u
), fixed AS (
  SELECT id, "createdAt", CASE WHEN b ~ '^[a-z]' AND length(b) >= 3 THEN b ELSE 'shop' || b END AS b
  FROM base
), ranked AS (
  SELECT id, b, row_number() OVER (PARTITION BY b ORDER BY "createdAt") AS rn FROM fixed
)
UPDATE "User" u
SET "loginId" = CASE WHEN r.rn = 1 THEN r.b ELSE r.b || r.rn END
FROM ranked r
WHERE r.id = u.id;

ALTER TABLE "User" ALTER COLUMN "loginId" SET NOT NULL;
CREATE UNIQUE INDEX "User_loginId_key" ON "User"("loginId");
