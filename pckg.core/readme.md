In honour of Clint Eastwood and the Man with No Name

![Clint Eastwood](https://raw.githubusercontent.com/Pavel-Husakouski/loose-match/main/img/clint_eastwood.jpg "Clint Eastwood as the Man with No Name")

# @beeff/loose-match

An asymmetric pattern matching library for TypeScript.

## Example

```typescript
import { match, oneOf, allOf, re, aString, aNumber, aBigInt, arrayOf } from '@beeff/loose-match';

it('create user request', async () => {
  const request = await createUserRequest(context, {username, password});

  match(request).with([
    '/users',
    {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': allOf(Bearer, oneOf(JWT, Hmac)),
            'Correlation-Id': Guid,
            'Transaction-Id': aBigInt(),
        },
        body: {
            username,
            password,
        }
    }
  ]);
});

it('created user', async () => {
  const request = await createUserRequest(username, password, token);
  const response = await fetch(...request);
  const json = await response.json();

  match(response).with({
    status: oneOf(200, 201), // weirdly, some return 200, some 201
    headers: {
        'Content-Type': 'application/json',
    }
  });
  match(json).with({
    id: Guid,
    username,
    capabilities: arrayOf(oneOf('read', 'write', 'delete', 'login')),
    token: undefined, // token must not be returned
    created: oneOf(aNumber(), DateISO) // some env return epoch, some return date in ISO format
  });
});

const Guid = re(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
const JWT = re(/[a-zA-Z0-9\-_]+?\.[a-zA-Z0-9\-_]+?\.[a-zA-Z0-9\-_]+/);
const Hmac = re(/[a-zA-Z0-9\-_]+?\.[a-zA-Z0-9\-_]+/);
const DateISO = re(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/);
const Bearer = re(/Bearer /);
```

## API surface

- **Top-level** (`@beeff/loose-match`) is the **expression** frontend: the combinators (`oneOf`, `allOf`,
  `re`, `aString`, `aNumber`, `aBigInt`, `arrayOf`, …), `match`, `validate`, `AssertionError`, and the shared
  types (`Issue`, `ValidationResult`, `serialize`, …).
- **`functions.*`** is the compiled function backend. Reach it via the namespace
  (`import { functions } from '@beeff/loose-match'`) or the deep import
  `@beeff/loose-match/lib/functions.js`. Compile any expression to a function rule with `toFunction(expr)`.

## Known issues

- **cyclic/deep schemas stack-overflow.** No cycle/depth guard in schema conversion and
  rendering (`__toExpression`, `expectedOf`, `diffOf`, `serialize`); a self-referencing or very
  deep schema throws `RangeError` instead of a clean error.
- **unsound `Infer` for predicate schemas under `strictFunctionTypes: false`.**
  `Infer<{ id: (value: string) => boolean }>` is `{ id: string }` (function backend) vs
  `{ id: never }` (expression backend); the unsound result is codified in `pckg.test.loose`.
- **`-0` collapses to `0`**
