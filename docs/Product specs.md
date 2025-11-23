# Product Specificatons

This document outlines the intent and features of the product under development.
It is focused on the user experience and will serve as a set of requirements for
the implementation design.

## Overview

NACE codes API will provide a way of identifying specific NACE code or set of
relevant codes based on a freehand textual description. The user can describe
some economic activity and the product will return one or more codes that match
this activity according to standard classfication.

## Features

### Classification

A public endpoint that accepts a textual description and returns one or more
codes. This is the core product feature. It functions through embeddings of
all official codes in different languages and finds the closest matches for
the description the consumer sends. Access to this endpoint is controlled
through an API key attached to the request.

### API key management

API keys are created and managed on a dedicated dashboard accessible to
registered users.

### Registration & Login

User can register a new account and login to access the dashboard. They need to
select a subscription tier and provide payment method before creating the API keys.

#### Subsription models - TBD

#### Payment management - TBD
