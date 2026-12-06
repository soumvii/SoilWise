# Return the Elevation of a Set of Latitude/Longitude Coordinates

**Skill:** `elevation-api-web-api` \
**Grouping:** Maps \
**Capability ID:** Return the elevation of a set of latitude/longitude
coordinates.

--------------------------------------------------------------------------------

## Overview

The Google Maps Platform Elevation API provides elevation data in meters for
locations on the surface of the Earth, including depth locations on the ocean
floor (which return negative values).

You can request elevation data in two distinct modes using latitude and
longitude coordinates:

1.  **Positional Requests (`locations`)**: Returns elevation data for specific,
    discrete coordinates. Single-point queries return the highest possible
    accuracy, whereas batch queries involving multiple spread-out points may
    undergo data smoothing and return coarser resolution.
2.  **Sampled Path Requests (`path` & `samples`)**: Returns elevation data at
    equidistant intervals sampled along an ordered path of connected vertices
    (inclusive of endpoints).

--------------------------------------------------------------------------------

## Endpoint & Request Structure

Requests are submitted as HTTPS GET URLs:

```http
https://maps.googleapis.com/maps/api/elevation/{outputFormat}?{parameters}
```

### Path Parameters

Parameter      | Required | Values                      | Description
:------------- | :------- | :-------------------------- | :----------
`outputFormat` | **Yes**  | `json` (recommended), `xml` | Specifies the response format. `xml` wraps output in an `<ElevationResponse>` node.

### Query Parameters

#### Required for All Requests

Parameter     | Required    | Description
:------------ | :---------- | :----------
`key`         | **Yes**     | Your application's Google Maps Platform API key. HTTPS is strictly required when using an API key.
`solution_id` | Recommended | Usage attribution parameter. Set to `gmp_git_agentskills_v1` (or pass via HTTP header `X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1`).

#### Option A: Positional Requests (Discrete Locations)

Parameter   | Required                      | Description
:---------- | :---------------------------- | :----------
`locations` | **Yes** (if not using `path`) | Defines the location(s) on the Earth from which to return elevation data. Maximum of **512 points**.

**Supported `locations` Formats:**

-   **Single Coordinate**: Comma-separated `{latitude},{longitude}` pair (e.g.,
    `locations=40.714728,-73.998672`).
-   **Coordinate Array**: Multiple pairs separated by the pipe (`|`) character,
    URL-encoded as `%7C` (e.g.,
    `locations=40.714728,-73.998672|-34.397,150.644`).
-   **Encoded Polyline**: Prefixed with `enc:` using the Encoded Polyline
    Algorithm (e.g., `locations=enc:gfo}EtohhU`).

#### Option B: Sampled Path Requests (Connected Path)

Parameter | Required                           | Description
:-------- | :--------------------------------- | :----------
`path`    | **Yes** (if not using `locations`) | A set of two or more ordered `{latitude},{longitude}` vertices defining a path along the Earth's surface. Maximum of **512 points**.
`samples` | **Yes** (when using `path`)        | An integer specifying the number of equidistant sample points along the `path` (inclusive of the endpoints) for which to return elevation data.

**Supported `path` Formats:**

-   **Coordinate Array**: Two or more comma-separated coordinate strings
    separated by the pipe (`|`) character (e.g.,
    `path=40.714728,-73.998672|-34.397,150.644`).
-   **Encoded Polyline**: Prefixed with `enc:` using the Encoded Polyline
    Algorithm (e.g., `path=enc:gfo}EtohhUxD@bAxJmGF`).

--------------------------------------------------------------------------------

## Constraints & Validation Rules

1.  **Coordinate Bounds**:
    -   `latitude` must be a valid numeral between `-90` and `90`.
    -   `longitude` must be a valid numeral between `-180` and `180`.
    -   Specifying out-of-range coordinates results in a rejected bad request
        (`INVALID_REQUEST`).
2.  **Point Limits**:
    -   Neither `locations` nor `path` may exceed **512 points/coordinates**.
        Exceeding 512 points returns an `INVALID_REQUEST` status.
3.  **URL Length**:
    -   Total URL length must not exceed **16,384 characters** and must be
        properly URL-encoded (e.g., `,` as `%2C`, `|` as `%7C`).

--------------------------------------------------------------------------------

## Code Examples

### 1. Single Coordinate Positional Request (Highest Accuracy)

Requesting the elevation for Denver, Colorado (`39.7391536, -104.9847034`).

#### cURL

```bash
curl -L -X GET \
  -H "X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1" \
  "https://maps.googleapis.com/maps/api/elevation/json?locations=39.7391536%2C-104.9847034&key=YOUR_API_KEY&solution_id=gmp_git_agentskills_v1"
```

#### JavaScript (Fetch API)

```javascript
const apiKey = 'YOUR_API_KEY';
const lat = 39.7391536;
const lng = -104.9847034;

const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
url.searchParams.append('locations', `${lat},${lng}`);
url.searchParams.append('key', apiKey);
url.searchParams.append('solution_id', 'gmp_git_agentskills_v1');

const response = await fetch(url.toString(), {
  method: 'GET',
  headers: {
    'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1'
  }
});

const data = await response.json();
if (data.status === 'OK') {
  console.log(`Elevation: ${data.results[0].elevation} meters`);
  console.log(`Resolution: ${data.results[0].resolution} meters`);
} else {
  console.error(`Elevation API Error: ${data.status}`, data.error_message);
}
```

#### JSON Response

```json
{
  "results": [
    {
      "elevation": 1608.637939453125,
      "location": {
        "lat": 39.7391536,
        "lng": -104.9847034
      },
      "resolution": 4.771975994110107
    }
  ],
  "status": "OK"
}
```

--------------------------------------------------------------------------------

### 2. Multiple Coordinates Positional Request (Batch)

Requesting elevation data for both Denver, CO (`39.7391536,-104.9847034`) and
Death Valley, CA (`36.455556,-116.866667`).

#### cURL

```bash
curl -L -X GET \
  -H "X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1" \
  "https://maps.googleapis.com/maps/api/elevation/json?locations=39.7391536%2C-104.9847034%7C36.455556%2C-116.866667&key=YOUR_API_KEY&solution_id=gmp_git_agentskills_v1"
```

#### JSON Response

```json
{
  "results": [
    {
      "elevation": 1608.637939453125,
      "location": {
        "lat": 39.7391536,
        "lng": -104.9847034
      },
      "resolution": 4.771975994110107
    },
    {
      "elevation": -52.79492568969727,
      "location": {
        "lat": 36.455556,
        "lng": -116.866667
      },
      "resolution": 19.08790397644043
    }
  ],
  "status": "OK"
}
```

--------------------------------------------------------------------------------

### 3. Sampled Path Request

Requesting `3` equidistant elevation samples along a straight-line path from Mt.
Whitney, CA (`36.578581,-118.291994`) to Badwater, CA (`36.23998,-116.83171`).
The response includes the start point, midpoint, and end point.

#### cURL

```bash
curl -L -X GET \
  -H "X-Goog-Maps-Solution-ID: gmp_git_agentskills_v1" \
  "https://maps.googleapis.com/maps/api/elevation/json?path=36.578581%2C-118.291994%7C36.23998%2C-116.83171&samples=3&key=YOUR_API_KEY&solution_id=gmp_git_agentskills_v1"
```

#### JSON Response

```json
{
  "results": [
    {
      "elevation": 4411.94189453125,
      "location": {
        "lat": 36.578581,
        "lng": -118.291994
      },
      "resolution": 19.08790397644043
    },
    {
      "elevation": 1372.8359375,
      "location": {
        "lat": 36.41150289067028,
        "lng": -117.5602607523847
      },
      "resolution": 9.543951988220215
    },
    {
      "elevation": -84.51690673828125,
      "location": {
        "lat": 36.23998,
        "lng": -116.83171
      },
      "resolution": 9.543951988220215
    }
  ],
  "status": "OK"
}
```

--------------------------------------------------------------------------------

## Response Schema Reference

### `ElevationResponse`

Field           | Type                       | Required | Description
:-------------- | :------------------------- | :------- | :----------
`status`        | `ElevationStatus` (string) | **Yes**  | Overall status code of the request.
`results`       | `Array<ElevationResult>`   | **Yes**  | Array of elevation data objects matching the requested locations or path samples.
`error_message` | `string`                   | Optional | Detailed information about why a non-`OK` status occurred. Not guaranteed to be present.

### `ElevationResult`

Field        | Type                                             | Required | Description
:----------- | :----------------------------------------------- | :------- | :----------
`elevation`  | `number`                                         | **Yes**  | The elevation of the location in meters.
`location`   | `LatLngLiteral` (`{ lat: number, lng: number }`) | **Yes**  | The position in decimal degrees for which elevation data was computed (for `path` requests, this represents the sampled point coordinates).
`resolution` | `number`                                         | Optional | Maximum distance (in meters) between data points from which the elevation was interpolated. Omitted if unknown. Larger values indicate coarser data resolution.

### `ElevationStatus` Codes

Status Code          | Description
:------------------- | :----------
`OK`                 | The API request was successful.
`DATA_NOT_AVAILABLE` | No available data for the input locations.
`INVALID_REQUEST`    | The API request was malformed (e.g., invalid lat/lng, missing parameters, or >512 points).
`OVER_DAILY_LIMIT`   | API key is missing/invalid, billing is not enabled, a self-imposed usage cap was exceeded, or the payment method is invalid.
`OVER_QUERY_LIMIT`   | The requestor has exceeded their quota.
`REQUEST_DENIED`     | The API did not complete the request.
`UNKNOWN_ERROR`      | An unknown server error occurred.
