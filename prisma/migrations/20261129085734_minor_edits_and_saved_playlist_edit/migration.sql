/*
  Warnings:

  - You are about to drop the column `userId` on the `Comment` table. All the data in the column will be lost.
  - You are about to drop the column `SavedPlaylists` on the `Profile` table. All the data in the column will be lost.
  - The primary key for the `Song` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - Added the required column `playlistId` to the `Comment` table without a default value. This is not possible if the table is not empty.
  - Added the required column `bio` to the `Profile` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Comment" DROP CONSTRAINT "Comment_userId_fkey";

-- AlterTable
ALTER TABLE "Comment" DROP COLUMN "userId",
ADD COLUMN     "playlistId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "Profile" DROP COLUMN "SavedPlaylists",
ADD COLUMN     "bio" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Song" DROP CONSTRAINT "Song_pkey",
ADD COLUMN     "songId" SERIAL NOT NULL,
ADD CONSTRAINT "Song_pkey" PRIMARY KEY ("songId");

-- CreateTable
CREATE TABLE "_PlaylistToProfile" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_PlaylistToProfile_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_PlaylistToProfile_B_index" ON "_PlaylistToProfile"("B");

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_playlistId_fkey" FOREIGN KEY ("playlistId") REFERENCES "Playlist"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PlaylistToProfile" ADD CONSTRAINT "_PlaylistToProfile_A_fkey" FOREIGN KEY ("A") REFERENCES "Playlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PlaylistToProfile" ADD CONSTRAINT "_PlaylistToProfile_B_fkey" FOREIGN KEY ("B") REFERENCES "Profile"("profileId") ON DELETE CASCADE ON UPDATE CASCADE;
