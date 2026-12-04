CREATE TABLE "trip_covers" (
    "trip_id" UUID NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trip_covers_pkey" PRIMARY KEY ("trip_id")
);

ALTER TABLE "trip_covers" ADD CONSTRAINT "trip_covers_trip_id_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
