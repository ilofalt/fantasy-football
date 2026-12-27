locals {
  auth_function_name = "fantasy-football-auth"
}

# Accounts and login sessions. Single string key; `ttl` expires old sessions.
resource "aws_dynamodb_table" "auth" {
  name         = "fantasy-football-auth"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "pk"

  attribute {
    name = "pk"
    type = "S"
  }

  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  # The table holds the beta league, Second Season, bets, chat and finished weeks' scores. If a bad write
  # or a reset wipes something, it can be restored to any second in the last 35 days (AWS console:
  # DynamoDB > Tables > fantasy-football-auth > Backups > Restore to point in time, into a new table).
  point_in_time_recovery {
    enabled = true
  }

  # Nobody (Terraform included) can delete the table without turning this off first.
  deletion_protection_enabled = true
}

# Built by `npm run build:lambda` (esbuild bundles lambda/auth/handler.ts).
data "archive_file" "auth" {
  type        = "zip"
  source_file = "${path.module}/build/auth/index.mjs"
  output_path = "${path.module}/build/auth.zip"
}

resource "aws_cloudwatch_log_group" "auth" {
  name              = "/aws/lambda/${local.auth_function_name}"
  retention_in_days = 14
}

data "aws_iam_policy_document" "auth_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "auth" {
  name               = "${local.auth_function_name}-lambda"
  assume_role_policy = data.aws_iam_policy_document.auth_assume.json
}

# Least-privilege: only this table, only the calls the handler makes.
data "aws_iam_policy_document" "auth" {
  statement {
    effect    = "Allow"
    actions   = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:UpdateItem", "dynamodb:Scan"]
    resources = [aws_dynamodb_table.auth.arn]
  }

  # Sending "something changed" notes to open beta pages (infra/beta-push.tf).
  statement {
    effect    = "Allow"
    actions   = ["execute-api:ManageConnections"]
    resources = ["${aws_apigatewayv2_api.beta_ws.execution_arn}/${aws_apigatewayv2_stage.beta_ws.name}/POST/@connections/*"]
  }

  # The waiver record (infra/waiver-record.tf): written once, read back if two requests race. No deletes.
  statement {
    effect    = "Allow"
    actions   = ["s3:PutObject", "s3:GetObject"]
    resources = ["${aws_s3_bucket.waiver_record.arn}/*"]
  }

  # The auth function and the every-minute tick (infra/tick.tf) share this role.
  statement {
    effect    = "Allow"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.auth.arn}:*", "${aws_cloudwatch_log_group.tick.arn}:*"]
  }
}

resource "aws_iam_role_policy" "auth" {
  name   = "auth"
  role   = aws_iam_role.auth.id
  policy = data.aws_iam_policy_document.auth.json
}

resource "aws_lambda_function" "auth" {
  function_name    = local.auth_function_name
  role             = aws_iam_role.auth.arn
  runtime          = "nodejs24.x"
  handler          = "index.handler"
  filename         = data.archive_file.auth.output_path
  source_code_hash = data.archive_file.auth.output_base64sha256
  timeout          = 10
  # The beta's season-stats and injury requests use up to ~240 MB; 512 leaves room and also buys more CPU.
  memory_size = 512

  environment {
    variables = {
      TABLE = aws_dynamodb_table.auth.name
      # Where each waiver run's record goes before it's settled (infra/waiver-record.tf).
      WAIVER_RECORD_BUCKET = aws_s3_bucket.waiver_record.bucket
      # Where to send notes to open beta pages: https://<api-id>.execute-api.<region>.amazonaws.com/ws
      WS_ENDPOINT = "${replace(aws_apigatewayv2_api.beta_ws.api_endpoint, "wss://", "https://")}/ws"
    }
  }

  # The code itself is deployed by GitHub Actions on every push to main (.github/workflows/deploy.yml),
  # so a `terraform apply` with an old local build in infra/build/ can't roll it back.
  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }

  depends_on = [aws_cloudwatch_log_group.auth]
}

# CloudFront is the public entry point (/api/* on the site's own domain), so
# the session cookie is first-party. The URL itself is open; the handler does
# its own auth.
resource "aws_lambda_function_url" "auth" {
  function_name      = aws_lambda_function.auth.function_name
  authorization_type = "NONE"
}
