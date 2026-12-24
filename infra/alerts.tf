# Alarms when something breaks, emailed to var.alert_email. Set it in infra/terraform.tfvars, which git
# ignores:
#
#   alert_email = "you@example.com"
#
# After the first `terraform apply` with it set, AWS sends that address a confirmation email; nothing
# arrives until the link in it is clicked. Each alarm emails once when it goes off and once when it's
# back to normal, not every minute in between. Pushes to main keep whichever address was applied last.

variable "alert_email" {
  description = "Email address for alarms (Lambda errors, stale live points). Empty: alarms still show in CloudWatch but email nobody."
  type        = string
  default     = ""
}

resource "aws_sns_topic" "alerts" {
  name = "fantasy-football-alerts"
}

resource "aws_sns_topic_subscription" "alerts_email" {
  count     = var.alert_email == "" ? 0 : 1
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

locals {
  alarmed_functions = {
    auth       = aws_lambda_function.auth.function_name
    tick       = aws_lambda_function.tick.function_name
    scoreboard = aws_lambda_function.scoreboard.function_name
  }
}

# A function crashed or timed out.
resource "aws_cloudwatch_metric_alarm" "lambda_errors" {
  for_each            = local.alarmed_functions
  alarm_name          = "${each.value}-errors"
  alarm_description   = "${each.value} crashed or timed out. Its log: CloudWatch > Log groups > /aws/lambda/${each.value}."
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  dimensions          = { FunctionName = each.value }
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
}

# The tick runs its parts side by side and logs "tick failed" when one of them throws, without failing
# the whole run, so those don't show up as Lambda errors. Counted from the log instead.
resource "aws_cloudwatch_log_metric_filter" "tick_failed" {
  name           = "fantasy-football-tick-failed"
  log_group_name = aws_cloudwatch_log_group.tick.name
  pattern        = "\"tick failed\""

  metric_transformation {
    name      = "TickFailures"
    namespace = "FantasyFootball"
    value     = "1"
  }
}

resource "aws_cloudwatch_metric_alarm" "tick_failed" {
  alarm_name          = "fantasy-football-tick-failing"
  alarm_description   = "Part of the every-minute tick (waivers, trades, weeks, results, alerts) keeps failing. Search /aws/lambda/fantasy-football-tick for \"tick failed\"."
  namespace           = "FantasyFootball"
  metric_name         = "TickFailures"
  statistic           = "Sum"
  period              = 300
  # Two bad five-minute stretches out of three, so one blip at ESPN doesn't email anyone.
  evaluation_periods  = 3
  datapoints_to_alarm = 2
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
}

# The tick checks once a minute that data/live-points.json is fresh while an NFL game is on, and logs
# LIVE_POINTS_STALE when it's more than 5 minutes old (lambda/auth/watch.ts).
resource "aws_cloudwatch_log_metric_filter" "live_stale" {
  name           = "fantasy-football-live-points-stale"
  log_group_name = aws_cloudwatch_log_group.tick.name
  pattern        = "\"LIVE_POINTS_STALE\""

  metric_transformation {
    name      = "LivePointsStale"
    namespace = "FantasyFootball"
    value     = "1"
  }
}

resource "aws_cloudwatch_metric_alarm" "live_stale" {
  alarm_name          = "fantasy-football-live-points-stale"
  alarm_description   = "Live points haven't updated for over 5 minutes during a game. Check /aws/lambda/fantasy-football-scoreboard."
  namespace           = "FantasyFootball"
  metric_name         = "LivePointsStale"
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
}
