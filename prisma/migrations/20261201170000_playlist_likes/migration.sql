CREATE TABLE "_PlaylistLikes" (
  "A" INTEGER NOT NULL,
  "B" INTEGER NOT NULL,
  CONSTRAINT "_PlaylistLikes_AB_pkey" PRIMARY KEY ("A", "B")
);
CREATE INDEX "_PlaylistLikes_B_index" ON "_PlaylistLikes"("B");
ALTER TABLE "_PlaylistLikes" ADD CONSTRAINT "_PlaylistLikes_A_fkey" FOREIGN KEY ("A") REFERENCES "Playlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_PlaylistLikes" ADD CONSTRAINT "_PlaylistLikes_B_fkey" FOREIGN KEY ("B") REFERENCES "Profile"("profileId") ON DELETE CASCADE ON UPDATE CASCADE;
