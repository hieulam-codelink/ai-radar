CREATE TABLE `benchmarks` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`version` text,
	`domain` text
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` integer PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`target` text NOT NULL,
	`reason` text
);
--> statement-breakpoint
CREATE TABLE `findings` (
	`id` integer PRIMARY KEY NOT NULL,
	`snapshot_id` integer NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`url` text NOT NULL,
	`summary` text,
	`payload` text,
	`published_on` text,
	`status` text DEFAULT 'new' NOT NULL,
	FOREIGN KEY (`snapshot_id`) REFERENCES `snapshots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `findings_kind_url_title_unique` ON `findings` (`kind`,`url`,`title`);--> statement-breakpoint
CREATE TABLE `harnesses` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`version` text
);
--> statement-breakpoint
CREATE TABLE `model_names` (
	`source_id` text NOT NULL,
	`name` text NOT NULL,
	`model_id` text NOT NULL,
	`build` text,
	`from_date` text NOT NULL,
	`to_date` text,
	PRIMARY KEY(`source_id`, `name`, `from_date`),
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`model_id`) REFERENCES `models`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `models` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`family` text,
	`vendor` text,
	`open_weight` integer,
	`license` text
);
--> statement-breakpoint
CREATE TABLE `prices` (
	`id` integer PRIMARY KEY NOT NULL,
	`model_id` text NOT NULL,
	`host` text NOT NULL,
	`input_usd` real NOT NULL,
	`output_usd` real NOT NULL,
	`valid_from` text NOT NULL,
	`snapshot_id` integer NOT NULL,
	FOREIGN KEY (`model_id`) REFERENCES `models`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`snapshot_id`) REFERENCES `snapshots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `rounds` (
	`id` text PRIMARY KEY NOT NULL,
	`started_on` text NOT NULL,
	`reason` text
);
--> statement-breakpoint
CREATE TABLE `runs` (
	`id` integer PRIMARY KEY NOT NULL,
	`round_id` text NOT NULL,
	`task_id` text NOT NULL,
	`model_asked` text NOT NULL,
	`model_answered` text,
	`host` text,
	`harness_id` text NOT NULL,
	`effort` text,
	`attempt` integer NOT NULL,
	`passed` integer NOT NULL,
	`cost_usd` real,
	`seconds` real,
	`log_file` text NOT NULL,
	`started_at` text NOT NULL,
	FOREIGN KEY (`round_id`) REFERENCES `rounds`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`model_asked`) REFERENCES `models`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`harness_id`) REFERENCES `harnesses`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `scores` (
	`id` integer PRIMARY KEY NOT NULL,
	`model_id` text NOT NULL,
	`benchmark_id` text NOT NULL,
	`harness_id` text,
	`effort` text,
	`value` real NOT NULL,
	`margin` real,
	`runs` integer,
	`tested_on` text,
	`published_on` text,
	`first_seen` text NOT NULL,
	`source_id` text NOT NULL,
	`snapshot_id` integer NOT NULL,
	`copy_of` integer,
	`replaces` integer,
	FOREIGN KEY (`model_id`) REFERENCES `models`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`benchmark_id`) REFERENCES `benchmarks`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`harness_id`) REFERENCES `harnesses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`snapshot_id`) REFERENCES `snapshots`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`copy_of`) REFERENCES `scores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`replaces`) REFERENCES `scores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `snapshots` (
	`id` integer PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`fetched_at` text NOT NULL,
	`sha256` text NOT NULL,
	`file` text NOT NULL,
	`item_count` integer NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `snapshots_source_id_sha256_unique` ON `snapshots` (`source_id`,`sha256`);--> statement-breakpoint
CREATE TABLE `sources` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`url` text NOT NULL,
	`read_by` text NOT NULL,
	`terms` text NOT NULL,
	`state` text DEFAULT 'new' NOT NULL,
	`last_ok_at` text,
	`last_error` text
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`domain` text NOT NULL,
	`repo` text NOT NULL,
	`start_commit` text NOT NULL,
	`prompt` text NOT NULL,
	`check_command` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `verdicts` (
	`id` integer PRIMARY KEY NOT NULL,
	`model_id` text NOT NULL,
	`harness_id` text,
	`domain` text NOT NULL,
	`choice` text NOT NULL,
	`reason` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` text NOT NULL,
	FOREIGN KEY (`model_id`) REFERENCES `models`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`harness_id`) REFERENCES `harnesses`(`id`) ON UPDATE no action ON DELETE no action
);
