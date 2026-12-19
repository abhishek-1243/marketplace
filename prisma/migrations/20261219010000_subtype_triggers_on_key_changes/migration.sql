-- The listing/product-detail check only depends on Listing.id, Listing.kind and the detail rows' listingId.
-- Firing it on every update made ordinary writes (an exclusive reservation, marking a listing sold) take a
-- FOR UPDATE lock on the listing at commit, which deadlocked with concurrent checkouts holding a foreign-key
-- lock on the same listing. Re-create the triggers so they only fire when those key columns change.
DROP TRIGGER listing_subtype_check ON "Listing";
DROP TRIGGER beat_subtype_check ON "Beat";
DROP TRIGGER sound_pack_subtype_check ON "SoundPack";

CREATE CONSTRAINT TRIGGER listing_subtype_check AFTER INSERT OR UPDATE OF "id", "kind" OR DELETE ON "Listing"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_listing_subtype();
CREATE CONSTRAINT TRIGGER beat_subtype_check AFTER INSERT OR UPDATE OF "listingId" OR DELETE ON "Beat"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_listing_subtype();
CREATE CONSTRAINT TRIGGER sound_pack_subtype_check AFTER INSERT OR UPDATE OF "listingId" OR DELETE ON "SoundPack"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_listing_subtype();
