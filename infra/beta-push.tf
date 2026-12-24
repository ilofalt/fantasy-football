# Live updates for every page (league site, beta, Second Season). Open pages keep a WebSocket to this API
# (through CloudFront at /ws, so the login cookie comes along). The auth Lambda handles connecting and
# leaving and sends chat messages and league changes; the scoreboard Lambda sends live scores as they
# change (lambda/auth/beta-push.ts). Pages nobody is logged in on get only live scores.

resource "aws_apigatewayv2_api" "beta_ws" {
  name                       = "fantasy-football-beta-ws"
  protocol_type              = "WEBSOCKET"
  route_selection_expression = "$request.body.action"
}

resource "aws_apigatewayv2_integration" "beta_ws" {
  api_id           = aws_apigatewayv2_api.beta_ws.id
  integration_type = "AWS_PROXY"
  integration_uri  = aws_lambda_function.auth.invoke_arn
}

# Connecting (checks the login, if any), leaving, and anything the page sends (only keep-alive pings).
resource "aws_apigatewayv2_route" "beta_ws" {
  for_each  = toset(["$connect", "$disconnect", "$default"])
  api_id    = aws_apigatewayv2_api.beta_ws.id
  route_key = each.key
  target    = "integrations/${aws_apigatewayv2_integration.beta_ws.id}"
}

# Named "ws" so CloudFront can pass the site's /ws path straight through.
resource "aws_apigatewayv2_stage" "beta_ws" {
  api_id      = aws_apigatewayv2_api.beta_ws.id
  name        = "ws"
  auto_deploy = true

  default_route_settings {
    throttling_burst_limit = 50
    throttling_rate_limit  = 20
  }
}

resource "aws_lambda_permission" "beta_ws" {
  statement_id  = "AllowBetaWebSocket"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.auth.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.beta_ws.execution_arn}/*"
}

# The every-minute check (waivers clearing, trade reviews ending, weeks closing, notes to open pages)
# runs in its own function: infra/tick.tf.
