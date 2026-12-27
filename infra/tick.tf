# Things that come due with no request to trigger them: waivers clearing, trade reviews ending, weeks
# closing, the league site's results and notifications, a new injury designation, live scores for open
# beta pages. Once a minute this function runs them.
#
# It's the auth function's own code (the same zip, deployed by .github/workflows/deploy.yml), in a
# function of its own so it gets a minute to finish when ESPN is slow, while page requests keep the
# auth function's short timeout. The handler tells the two apart by the event: { beta = "tick" }.

locals {
  tick_function_name = "fantasy-football-tick"
}

variable "youtube_api_key" {
  description = "YouTube Data API key for the beta's Highlights tab. In CI it's the YOUTUBE_API_KEY repository secret; by hand, set it in terraform.tfvars (not committed) or an apply turns highlights off."
  type        = string
  default     = ""
  sensitive   = true
}

resource "aws_cloudwatch_log_group" "tick" {
  name              = "/aws/lambda/${local.tick_function_name}"
  retention_in_days = 14
}

resource "aws_lambda_function" "tick" {
  function_name    = local.tick_function_name
  role             = aws_iam_role.auth.arn
  runtime          = "nodejs24.x"
  handler          = "index.handler"
  filename         = data.archive_file.auth.output_path
  source_code_hash = data.archive_file.auth.output_base64sha256
  timeout          = 60
  memory_size      = 512

  environment {
    variables = {
      # Finds the NFL's clips for the beta's Highlights tab (lambda/auth/highlights.ts). Empty = off.
      YOUTUBE_API_KEY      = var.youtube_api_key
      TABLE                = aws_dynamodb_table.auth.name
      WAIVER_RECORD_BUCKET = aws_s3_bucket.waiver_record.bucket
      WS_ENDPOINT          = "${replace(aws_apigatewayv2_api.beta_ws.api_endpoint, "wss://", "https://")}/ws"
    }
  }

  # Deployed by GitHub Actions with the auth function's code; see aws_lambda_function.auth.
  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }

  depends_on = [aws_cloudwatch_log_group.tick]
}

resource "aws_cloudwatch_event_rule" "beta_tick" {
  name                = "fantasy-football-beta-tick"
  schedule_expression = "rate(1 minute)"
}

resource "aws_cloudwatch_event_target" "beta_tick" {
  rule  = aws_cloudwatch_event_rule.beta_tick.name
  arn   = aws_lambda_function.tick.arn
  input = jsonencode({ beta = "tick" })
}

resource "aws_lambda_permission" "beta_tick" {
  statement_id  = "AllowBetaTick"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.tick.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.beta_tick.arn
}

# Keeps a copy of the auth function loaded, so a page's request doesn't wait about half a second for one to
# start. The function does nothing with { warm = true }. Every 5 minutes is inside Lambda's free allowance.
resource "aws_cloudwatch_event_rule" "auth_warm" {
  name                = "fantasy-football-auth-warm"
  schedule_expression = "rate(5 minutes)"
}

resource "aws_cloudwatch_event_target" "auth_warm" {
  rule  = aws_cloudwatch_event_rule.auth_warm.name
  arn   = aws_lambda_function.auth.arn
  input = jsonencode({ warm = true })
}

resource "aws_lambda_permission" "auth_warm" {
  statement_id  = "AllowWarm"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.auth.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.auth_warm.arn
}
