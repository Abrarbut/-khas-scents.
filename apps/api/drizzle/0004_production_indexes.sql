DROP INDEX "production_batches_status_idx";--> statement-breakpoint
CREATE INDEX "production_quality_checks_batch_idx" ON "production_quality_checks" USING btree ("batch_id","created_at");--> statement-breakpoint
CREATE INDEX "production_wastage_batch_idx" ON "production_wastage" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "production_batches_status_idx" ON "production_batches" USING btree ("status","completed_at");