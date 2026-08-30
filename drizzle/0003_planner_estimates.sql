CREATE TABLE `planner_estimates` (
	`title` text PRIMARY KEY NOT NULL,
	`sample_count` integer DEFAULT 0 NOT NULL,
	`total_planned` integer DEFAULT 0 NOT NULL,
	`total_actual` integer DEFAULT 0 NOT NULL,
	`last_actual` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_planner_estimates_updated_at` ON `planner_estimates` (`updated_at`);
--> statement-breakpoint
PRAGMA optimize;
