variable "yahoo_league_id" {
  description = "Yahoo Fantasy league ID — the number in football.fantasysports.yahoo.com/f1/<league_id>. Required before enabling the schedule."
  type        = string
  default     = ""

  validation {
    condition     = var.yahoo_league_id == "" || can(regex("^[0-9]+$", var.yahoo_league_id))
    error_message = "yahoo_league_id must be the numeric league ID."
  }
}

variable "scoreboard_schedule" {
  description = "How often the scoreboard Lambda checks ESPN and refreshes data/live-points.json"
  type        = string
  # Every minute. Runs with no game on just read ESPN's scoreboard and stop.
  default = "rate(1 minute)"
}

variable "scoreboard_schedule_enabled" {
  description = "Whether the schedule runs the scoreboard Lambda"
  type        = bool
  default     = true
}

locals {
  scoreboard_function_name = "fantasy-football-scoreboard"
  scoreboard_object_key    = "data/live-points.json"
  season_object_key        = "data/season-points.json"
}

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

# Built by `npm run build:lambda` (esbuild bundles lambda/scoreboard/handler.ts).
data "archive_file" "scoreboard" {
  type        = "zip"
  source_file = "${path.module}/build/scoreboard/index.mjs"
  output_path = "${path.module}/build/scoreboard.zip"
}

resource "aws_cloudwatch_log_group" "scoreboard" {
  name              = "/aws/lambda/${local.scoreboard_function_name}"
  retention_in_days = 14
}

data "aws_iam_policy_document" "scoreboard_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "scoreboard" {
  name               = "${local.scoreboard_function_name}-lambda"
  assume_role_policy = data.aws_iam_policy_document.scoreboard_assume.json
}

# Least-privilege: write the one live-points object, and log. ESPN needs no credentials.
data "aws_iam_policy_document" "scoreboard" {
  statement {
    effect    = "Allow"
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.site.arn}/${local.scoreboard_object_key}"]
  }

  # Finished games' points: read what's there, add to it, write it back.
  statement {
    effect    = "Allow"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = ["${aws_s3_bucket.site.arn}/${local.season_object_key}"]
  }

  # So a missing season file reads as "not found" instead of "access denied".
  statement {
    effect    = "Allow"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.site.arn]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = [local.season_object_key]
    }
  }

  statement {
    effect    = "Allow"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.scoreboard.arn}:*"]
  }
}

resource "aws_iam_role_policy" "scoreboard" {
  name   = "scoreboard"
  role   = aws_iam_role.scoreboard.id
  policy = data.aws_iam_policy_document.scoreboard.json
}

resource "aws_lambda_function" "scoreboard" {
  function_name    = local.scoreboard_function_name
  role             = aws_iam_role.scoreboard.arn
  runtime          = "nodejs24.x"
  handler          = "index.handler"
  filename         = data.archive_file.scoreboard.output_path
  source_code_hash = data.archive_file.scoreboard.output_base64sha256
  timeout          = 60
  memory_size      = 256

  environment {
    variables = {
      BUCKET     = aws_s3_bucket.site.id
      OBJECT_KEY = local.scoreboard_object_key
      SEASON_KEY = local.season_object_key
    }
  }

  # The code itself is deployed by GitHub Actions on every push to main (.github/workflows/deploy.yml),
  # so a `terraform apply` with an old local build in infra/build/ can't roll it back.
  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }

  depends_on = [aws_cloudwatch_log_group.scoreboard]
}

resource "aws_cloudwatch_event_rule" "scoreboard" {
  name                = "${local.scoreboard_function_name}-schedule"
  schedule_expression = var.scoreboard_schedule
  state               = var.scoreboard_schedule_enabled ? "ENABLED" : "DISABLED"
}

resource "aws_cloudwatch_event_target" "scoreboard" {
  rule = aws_cloudwatch_event_rule.scoreboard.name
  arn  = aws_lambda_function.scoreboard.arn
}

resource "aws_lambda_permission" "scoreboard_schedule" {
  statement_id  = "AllowEventBridgeInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.scoreboard.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.scoreboard.arn
}
