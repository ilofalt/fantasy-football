# Live updates for the beta. Open beta pages keep a WebSocket to this API (through CloudFront at
# /ws, so the login cookie comes along). The auth Lambda handles connecting and leaving, and sends
# each open page a short note when the league changes (lambda/auth/beta-push.ts).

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

# Connecting (checks the login), leaving, and anything the page sends (only keep-alive pings).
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

# Things that come due with no request to trigger them: waivers clearing, trade reviews ending, a
# new injury designation, live scores. Once a minute the Lambda checks; it does nothing while no
# beta page is open, and sends a note only when something changed.
resource "aws_cloudwatch_event_rule" "beta_tick" {
  name                = "fantasy-football-beta-tick"
  schedule_expression = "rate(1 minute)"
}

resource "aws_cloudwatch_event_target" "beta_tick" {
  rule  = aws_cloudwatch_event_rule.beta_tick.name
  arn   = aws_lambda_function.auth.arn
  input = jsonencode({ beta = "tick" })
}

resource "aws_lambda_permission" "beta_tick" {
  statement_id  = "AllowBetaTick"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.auth.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.beta_tick.arn
}
