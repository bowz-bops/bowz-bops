ALTER TABLE "Profile" ADD COLUMN "major" TEXT,
ADD COLUMN "hobbies" TEXT,
ADD COLUMN "favoriteArtists" TEXT,
ADD COLUMN "socialLinks" JSONB NOT NULL DEFAULT '[]';
