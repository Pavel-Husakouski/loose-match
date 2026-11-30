import { xdescribe, describe, it } from 'mocha';
import { match } from '../src';
import * as E from '../src/expressions';

// Life-like failing examples, all skipped via `it` (so the suite stays green).
// To see the diff error for a single case, flip its `it` to `it.only` and run:
//   npm run test -w pckg.core
// or target it by name from pckg.core:
//   ../node_modules/.bin/mocha --grep "case 3"

xdescribe('life examples (skipped)', () => {
  const Guid = E.re(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  const Email = E.re(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);

  it('case 1: http status code outside the allowed union', () => {
    match({ status: 503, body: {} }).with(
      E.objectShape({
        status: E.oneOf(200, 201),
        body: E.objectShape({}),
      })
    );
  });

  it('case 2: nested object field has the wrong type', () => {
    match({ body: { user: { id: 'u_1', name: 42 } } }).with(
      E.objectShape({
        body: E.objectShape({ user: E.objectShape({ id: Guid, name: E.aString() }) }),
      })
    );
  });

  it('case 3: array item at index 1 is not a number', () => {
    match([1, 'x', 3]).with(E.arrayOf(E.aNumber()));
  });

  it('case 4: array of objects has a bad field at a nested index', () => {
    match([{ id: 'a' }, { id: 42 }, { id: 'c' }]).with(E.arrayOf(E.objectShape({ id: E.aString() })));
  });

  it('case 5: required key is missing from the value', () => {
    match({}).with(E.objectShape({ id: E.aNumber() }));
  });

  it('case 6: email does not match the expected format', () => {
    match({ email: 'not-an-email' }).with(E.objectShape({ email: Email }));
  });

  it('case 7: role is not the expected literal', () => {
    match({ role: 'editor' }).with(E.objectShape({ role: E.literal('admin') }));
  });

  it('case 8: tuple has a non-number longitude at index 1', () => {
    match([10, 'x']).with(E.tuple([E.aNumber(), E.aNumber()]));
  });

  it('case 9: thrown value is the wrong class (opaque matcher)', () => {
    match(new RangeError('boom')).with(E.instanceOf(TypeError, { message: E.re(/^boom/) }));
  });

  it('case 10: deep nested nullable contact has an invalid email', () => {
    match({ profile: { contact: { email: 'alice' } } }).with(
      E.objectShape({
        profile: E.objectShape({
          contact: E.nullable(E.objectShape({ email: Email })),
        }),
      })
    );
  });
});
