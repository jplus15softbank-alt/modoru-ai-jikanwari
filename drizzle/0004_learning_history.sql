CREATE TABLE `learning_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT 1 NOT NULL,
	`updated_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `learning_settings` (`id`, `enabled`, `updated_at`)
VALUES (1, 1, datetime('now'));
--> statement-breakpoint
CREATE TABLE `task_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`client_event_id` text NOT NULL UNIQUE,
	`related_event_id` text,
	`plan_date` text NOT NULL,
	`task_id` text NOT NULL,
	`task_group_id` text NOT NULL,
	`title` text NOT NULL,
	`title_key` text NOT NULL,
	`category` text DEFAULT 'general' NOT NULL,
	`priority` text DEFAULT 'medium' NOT NULL,
	`deadline` text,
	`fixed` integer DEFAULT 0 NOT NULL,
	`planned_start` integer DEFAULT 0 NOT NULL,
	`planned_end` integer DEFAULT 0 NOT NULL,
	`planned_minutes` integer DEFAULT 0 NOT NULL,
	`requested_minutes` integer DEFAULT 0 NOT NULL,
	`actual_started_at` text,
	`actual_ended_at` text,
	`active_minutes` integer DEFAULT 0 NOT NULL,
	`continuous_minutes` integer DEFAULT 0 NOT NULL,
	`remaining_minutes` integer DEFAULT 0 NOT NULL,
	`outcome` text DEFAULT 'scheduled' NOT NULL,
	`stopped_early` integer DEFAULT 0 NOT NULL,
	`skipped` integer DEFAULT 0 NOT NULL,
	`became_unknown` integer DEFAULT 0 NOT NULL,
	`finished_early` integer DEFAULT 0 NOT NULL,
	`overran` integer DEFAULT 0 NOT NULL,
	`reschedule_count` integer DEFAULT 0 NOT NULL,
	`original_position` integer DEFAULT 0 NOT NULL,
	`changed_position` integer DEFAULT 0 NOT NULL,
	`change_reason` text,
	`completed_after_reschedule` integer DEFAULT 0 NOT NULL,
	`day_planned_minutes` integer DEFAULT 0 NOT NULL,
	`day_actual_minutes` integer DEFAULT 0 NOT NULL,
	`weekday` integer DEFAULT 0 NOT NULL,
	`time_bucket` text DEFAULT '' NOT NULL,
	`day_task_count` integer DEFAULT 0 NOT NULL,
	`segment_index` integer DEFAULT 1 NOT NULL,
	`segment_count` integer DEFAULT 1 NOT NULL,
	`event_type` text NOT NULL,
	`occurred_at` text NOT NULL,
	`context_json` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `daily_metrics` (
	`plan_date` text PRIMARY KEY NOT NULL,
	`planned_minutes` integer DEFAULT 0 NOT NULL,
	`actual_minutes` integer DEFAULT 0 NOT NULL,
	`task_count` integer DEFAULT 0 NOT NULL,
	`weekday` integer DEFAULT 0 NOT NULL,
	`is_closed` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_task_events_title_occurred` ON `task_events` (`title_key`,`occurred_at`);
--> statement-breakpoint
CREATE INDEX `idx_task_events_date_type` ON `task_events` (`plan_date`,`event_type`);
--> statement-breakpoint
CREATE INDEX `idx_task_events_category_bucket` ON `task_events` (`category`,`time_bucket`);
--> statement-breakpoint
PRAGMA optimize;
