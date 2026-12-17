# Plan

Use the existing same-origin BFF and a dedicated Nest controller rather than exposing Session as a generic CRUD resource. Implement bounded cursor listing and transactional conditional revocation with an audit record. The Users detail view supplies the user ID and localizes the confirmation, empty, retry and result states.
