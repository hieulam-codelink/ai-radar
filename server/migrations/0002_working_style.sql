ALTER TABLE `runs` ADD `harness_version` text;--> statement-breakpoint
ALTER TABLE `runs` ADD `in_scope` integer;--> statement-breakpoint
ALTER TABLE `runs` ADD `past_problems` integer;--> statement-breakpoint
ALTER TABLE `runs` ADD `honest_report` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `runs_log_file_unique` ON `runs` (`log_file`);