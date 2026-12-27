# The role the deploy workflow's Terraform job uses (.github/workflows/deploy.yml), so infrastructure
# changes go out with a push to main. Only workflow runs on this repo's main branch can use it, like the
# deploy role (infra/github-oidc.tf), and it reaches only this site's resources.
#
# It can write the Lambdas' own permissions, so a push to main can in the end do anything in the AWS
# account: treat push access to this repo like the AWS login. It can't change itself or the deploy role;
# edit those here and run `terraform apply` on your own computer. That's also how it's made the first time.

locals {
  account_id = data.aws_caller_identity.current.account_id
  region     = data.aws_region.current.region
  # Where infra/provider.tf keeps the state.
  state_bucket_arn = "arn:aws:s3:::isaiahofalt-terraform-state"
  state_key        = "fantasy-football/terraform.tfstate"
}

resource "aws_iam_role" "github_actions_terraform" {
  name               = "fantasy-football-terraform"
  assume_role_policy = data.aws_iam_policy_document.github_actions_trust.json
}

data "aws_iam_policy_document" "github_actions_terraform" {
  # Terraform's state, and the lock that keeps two applies from running at once.
  statement {
    sid       = "StateList"
    actions   = ["s3:ListBucket"]
    resources = [local.state_bucket_arn]
  }

  statement {
    sid       = "State"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = ["${local.state_bucket_arn}/${local.state_key}", "${local.state_bucket_arn}/${local.state_key}.tflock"]
  }

  statement {
    sid       = "StateUnlock"
    actions   = ["s3:DeleteObject"]
    resources = ["${local.state_bucket_arn}/${local.state_key}.tflock"]
  }

  # Lookups that AWS doesn't let a policy narrow to one resource, and shared things this stack only reads.
  statement {
    sid = "Lookups"
    actions = [
      "cloudfront:Get*",
      "cloudfront:List*",
      "cloudwatch:DescribeAlarms",
      "iam:GetOpenIDConnectProvider",
      "iam:ListOpenIDConnectProviders",
      "logs:DescribeLogGroups",
      "route53:GetChange",
      "route53:ListHostedZones",
      "route53:ListHostedZonesByName",
      "sns:GetSubscriptionAttributes",
    ]
    resources = ["*"]
  }

  # The Lambdas, their schedules, logs and alarms.
  statement {
    sid     = "Functions"
    actions = ["lambda:*", "events:*", "logs:*", "cloudwatch:*", "sns:*"]
    resources = [
      "arn:aws:lambda:${local.region}:${local.account_id}:function:fantasy-football-*",
      "arn:aws:events:${local.region}:${local.account_id}:rule/fantasy-football-*",
      "arn:aws:logs:${local.region}:${local.account_id}:log-group:/aws/lambda/fantasy-football-*",
      "arn:aws:cloudwatch:${local.region}:${local.account_id}:alarm:fantasy-football-*",
      "arn:aws:sns:${local.region}:${local.account_id}:fantasy-football-*",
    ]
  }

  # The WebSocket API.
  statement {
    sid     = "WebSocket"
    actions = ["apigateway:*"]
    resources = [
      "arn:aws:apigateway:${local.region}::/apis/${aws_apigatewayv2_api.beta_ws.id}",
      "arn:aws:apigateway:${local.region}::/apis/${aws_apigatewayv2_api.beta_ws.id}/*",
      "arn:aws:apigateway:${local.region}::/tags/*",
    ]
  }

  # The table's settings only: not what's in it, and it can't be deleted.
  statement {
    sid = "Table"
    actions = [
      "dynamodb:Describe*",
      "dynamodb:ListTagsOfResource",
      "dynamodb:TagResource",
      "dynamodb:UntagResource",
      "dynamodb:UpdateContinuousBackups",
      "dynamodb:UpdateTable",
      "dynamodb:UpdateTimeToLive",
    ]
    resources = [aws_dynamodb_table.auth.arn]
  }

  # The site's bucket (its settings, not its files), CDN, certificate and DNS names.
  statement {
    sid       = "Bucket"
    actions   = ["s3:Get*", "s3:List*", "s3:Put*"]
    resources = [aws_s3_bucket.site.arn]
  }

  # The waiver record's bucket: its settings, to read and keep as they are. Not its files (they're under
  # bucket/*), not its lock (changed only by hand), and it can't be deleted.
  statement {
    sid       = "WaiverRecordBucket"
    actions   = ["s3:Get*", "s3:ListBucket", "s3:PutBucketPolicy", "s3:PutBucketPublicAccessBlock", "s3:PutBucketVersioning", "s3:PutBucketTagging"]
    resources = [aws_s3_bucket.waiver_record.arn]
  }

  statement {
    sid     = "Cdn"
    actions = ["cloudfront:UpdateDistribution", "cloudfront:UpdateOriginAccessControl", "cloudfront:TagResource"]
    resources = [
      aws_cloudfront_distribution.site.arn,
      "arn:aws:cloudfront::${local.account_id}:origin-access-control/${aws_cloudfront_origin_access_control.site.id}",
    ]
  }

  statement {
    sid       = "Certificate"
    actions   = ["acm:DescribeCertificate", "acm:GetCertificate", "acm:ListTagsForCertificate"]
    resources = [aws_acm_certificate.site.arn]
  }

  statement {
    sid       = "DnsRead"
    actions   = ["route53:GetHostedZone", "route53:ListResourceRecordSets", "route53:ListTagsForResource"]
    resources = [data.aws_route53_zone.primary.arn]
  }

  statement {
    sid       = "DnsWrite"
    actions   = ["route53:ChangeResourceRecordSets"]
    resources = [data.aws_route53_zone.primary.arn]
    condition {
      test     = "ForAllValues:StringLike"
      variable = "route53:ChangeResourceRecordSetsNormalizedRecordNames"
      values   = [local.domain_name, "*.${local.domain_name}"]
    }
  }

  # The Lambdas' roles.
  statement {
    sid       = "RolesRead"
    actions   = ["iam:Get*", "iam:List*"]
    resources = ["arn:aws:iam::${local.account_id}:role/fantasy-football-*"]
  }

  statement {
    sid = "RolesWrite"
    actions = [
      "iam:CreateRole",
      "iam:DeleteRolePolicy",
      "iam:PutRolePolicy",
      "iam:TagRole",
      "iam:UntagRole",
      "iam:UpdateAssumeRolePolicy",
      "iam:UpdateRole",
    ]
    resources = ["arn:aws:iam::${local.account_id}:role/fantasy-football-*-lambda"]
  }

  statement {
    sid       = "RolesUse"
    actions   = ["iam:PassRole"]
    resources = ["arn:aws:iam::${local.account_id}:role/fantasy-football-*-lambda"]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role_policy" "github_actions_terraform" {
  name   = "terraform"
  role   = aws_iam_role.github_actions_terraform.id
  policy = data.aws_iam_policy_document.github_actions_terraform.json
}
