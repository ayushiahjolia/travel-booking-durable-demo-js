# Travel Booking Durable Demo (TypeScript)

A complex multi-step travel booking workflow demonstrating [AWS Lambda Durable Functions](https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html) with the [OTel plugin](https://www.npmjs.com/package/@aws/durable-execution-sdk-js-otel) for distributed tracing in AWS X-Ray.

This example exercises **every major durable operation type** in a single realistic workflow, producing a rich trace tree visible in CloudWatch / X-Ray that spans multiple Lambda invocations.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Travel Booking Workflow                           │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌──────────────┐   ┌─────────────────┐   ┌──────────────────────┐    │
│  │   Validate   │──▶│ Process Payment │──▶│  Wait: Settlement    │    │
│  │   Request    │   │  (with retry)   │   │  (suspends Lambda)   │    │
│  └──────────────┘   └─────────────────┘   └──────────┬───────────┘    │
│                                                       │                 │
│                          ── New Invocation ──         │                 │
│                                                       ▼                 │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │                    Map: Book Segments                           │    │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────┐  │    │
│  │  │ Segment: JFK→LHR│  │ Segment: LHR→CDG│  │Segment: CDG→ │  │    │
│  │  │  • Book Flight  │  │  • Book Flight  │  │JFK           │  │    │
│  │  │  • Book Hotel   │  │  • Book Hotel   │  │  • Book      │  │    │
│  │  │  • Book Car     │  │                 │  │    Flight    │  │    │
│  │  └─────────────────┘  └─────────────────┘  └──────────────┘  │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                                    │                                    │
│                                    ▼                                    │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │              Parallel: Post-Booking Notifications               │    │
│  │  ┌──────────────────────┐  ┌───────────────────────────────┐  │    │
│  │  │ Branch: Send Email   │  │ Branch: Credit Loyalty Points │  │    │
│  │  └──────────────────────┘  └───────────────────────────────┘  │    │
│  └────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────┘
```

## Durable Operations Exercised

| Operation | What it demonstrates |
|-----------|---------------------|
| `step()` | Basic operation span with attempt tracking |
| `step()` + retry | Multiple attempt spans under one operation (payment fails once) |
| `wait()` | Multi-invocation trace stitching — same trace ID across Lambda invocations |
| `map()` | Concurrent processing of items — parallel child spans |
| Child contexts | Nested span hierarchy within each map item |
| `parallel()` | Fan-out branches as sibling spans |

## OTel Tracing Setup

The TypeScript SDK's OTel plugin uses the **ADOT Lambda Layer** with `AWS_LAMBDA_EXEC_WRAPPER=/opt/otel-instrument`. This is the recommended approach from the SDK documentation.

### Handler Setup

```typescript
import { withDurableExecution } from "@aws/durable-execution-sdk-js";
import { DurableExecutionOtelPlugin } from "@aws/durable-execution-sdk-js-otel";

export const lambdaHandler = withDurableExecution(handler, {
  plugins: [new DurableExecutionOtelPlugin()],
});
```

### SAM Template Configuration

```yaml
TravelBookingFunction:
  Type: AWS::Serverless::Function
  Properties:
    Tracing: Active
    Layers:
      - !Sub arn:aws:lambda:${AWS::Region}:615299751070:layer:AWSOpenTelemetryDistroJs:${AdotLayerVersion}
    Environment:
      Variables:
        AWS_LAMBDA_EXEC_WRAPPER: /opt/otel-instrument
```

## Prerequisites

- Node.js 22+
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- AWS CLI configured with appropriate credentials
- An AWS account with Lambda Durable Functions enabled

## Build

```bash
npm install
npm run build
```

## Deploy

```bash
# First time — guided will prompt for parameters
sam build && sam deploy --guided

# Subsequent deployments
sam build && sam deploy
```

After deploying, publish a version (durable functions require a qualified ARN):

```bash
aws lambda publish-version --function-name travel-booking-workflow-js --region us-west-2
```

## Invoke

```bash
aws lambda invoke \
  --function-name "travel-booking-workflow-js:<version>" \
  --payload file://event.json \
  --cli-binary-format raw-in-base64-out \
  --region us-west-2 \
  output.json

cat output.json
```

## View Traces

1. Open the [CloudWatch console](https://console.aws.amazon.com/cloudwatch/)
2. Navigate to **X-Ray traces** > **Traces**
3. Look for the `durable.invocation` service node
4. Click on a trace to see the full span tree across all invocations

## Project Structure

```
travel-booking-durable-demo-js/
├── package.json                    # Dependencies (SDK + OTel plugin)
├── tsconfig.json                   # TypeScript configuration
├── template.yaml                   # SAM template (IAM, ADOT layer, X-Ray)
├── event.json                      # Sample input (3-segment trip)
└── src/
    ├── handler/
    │   └── travel-booking-handler.ts   # Main workflow (all durable operations)
    ├── model/
    │   └── types.ts                    # TypeScript interfaces and enums
    └── service/
        ├── flight-service.ts           # Simulated flight GDS
        ├── hotel-service.ts            # Simulated hotel API
        ├── car-rental-service.ts       # Simulated car rental API
        ├── payment-service.ts          # Simulated payment gateway (fails once)
        └── notification-service.ts     # Simulated email + loyalty API
```

## Related SDKs

- **Java**: [aws-durable-execution-sdk-java-plugin-otel](https://central.sonatype.com/artifact/software.amazon.lambda.durable/aws-durable-execution-sdk-java-plugin-otel)
- **JavaScript/TypeScript**: [@aws/durable-execution-sdk-js-otel](https://www.npmjs.com/package/@aws/durable-execution-sdk-js-otel)
- **Python**: [aws-durable-execution-sdk-python-otel](https://pypi.org/project/aws-durable-execution-sdk-python-otel/)
