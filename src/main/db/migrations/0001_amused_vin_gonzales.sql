ALTER TABLE `tasks` ADD `planned_minutes` integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `start_time` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `end_time` text;--> statement-breakpoint
UPDATE `tasks` SET `planned_minutes` = `estimate_pomodoros` * `focus_minutes`;--> statement-breakpoint
WITH `ordered` AS (
  SELECT `id`, ROW_NUMBER() OVER (ORDER BY `sort_key` ASC, `created_at` ASC) AS `rn`
  FROM `tasks`
)
UPDATE `tasks`
SET `sort_key` = printf('%015d', (SELECT `rn` FROM `ordered` WHERE `ordered`.`id` = `tasks`.`id`));