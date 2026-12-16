# 🌿 GeoCool – Smart Urban Cooling Corridor Planner

**An intelligent route optimization system that helps users find environmentally comfortable routes by considering road-level temperature, vegetation, air quality, population density, and terrain characteristics.**

GeoCool goes beyond conventional shortest-path navigation by identifying routes that prioritize environmental comfort, helping users make more sustainable and comfortable travel decisions.

---

## 🚀 Overview

Traditional navigation systems primarily optimize routes based on distance or travel time. However, the shortest route is not necessarily the most comfortable one.

In urban environments, factors such as land surface temperature, vegetation coverage, pollution, population density, and road slope can significantly influence the comfort of a journey.

**GeoCool addresses this problem through a data-driven route optimization approach.**

It compares:
- **Shortest Route:** The route that minimizes total geographical distance.
- **GeoCool Route:** An environmentally optimized route that prioritizes cooler, greener, and more comfortable road segments.

Users can visualize both routes on an interactive map, compare their environmental characteristics, and evaluate additional travel metrics.

---

## ✨ Key Features

- **🌍 Intelligent Route Optimization:** Finds environmentally comfortable routes using road-level environmental suitability scores.
- **🗺️ Interactive Map Visualization:** Displays optimized routes and geographical information using React Leaflet.
- **🌡️ Environmental Analysis:** Considers Land Surface Temperature (LST), Normalized Difference Vegetation Index (NDVI), PM2.5, population density, and terrain slope.
- **🤖 Machine Learning Integration:** Uses a Random Forest model to learn environmental comfort scores from multiple geographical features.
- **📊 Route Comparison:** Compares the shortest and GeoCool routes based on distance and environmental characteristics.
- **⛽ Travel Cost Estimation:** Calculates estimated travel time, fuel consumption, and fuel cost based on configurable vehicle parameters.
- **🌱 Environmental Insights:** Provides length-weighted average environmental metrics along each route.
- **💨 Air Quality Information:** Displays live PM2.5 information from Open-Meteo.
- **📈 Explainable Results:** Provides feature-based comparisons to help users understand why a route is environmentally preferable.

---

## 🏗️ System Architecture

GeoCool follows a three-layer architecture, separating the user interface, backend orchestration, and route optimization engine.

```mermaid
flowchart TD
    A["User"] --> B["React Frontend"]
    B --> C["Spring Boot Backend"]
    C --> D["Python Route Optimization Engine"]
    D --> E["OpenStreetMap Road Network"]
    D --> F["Environmental Dataset"]
    D --> G["Random Forest Model"]
    D --> H["Route Optimization"]
    H --> C
    C --> B
    B --> I["Interactive Map & Route Comparison"]
```

### Architecture Components

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React, Vite | User interface and map visualization |
| Mapping | Leaflet, React Leaflet | Geographical visualization |
| Backend | Java, Spring Boot | REST API and service orchestration |
| Optimization Engine | Python, Flask | Environmental scoring and route optimization |
| Machine Learning | Scikit-learn | Random Forest-based score prediction |
| Road Network | OpenStreetMap, OSMnx | Road network extraction and graph construction |

---

## 🧠 Route Optimization Methodology

GeoCool evaluates road segments using multiple environmental parameters.

### 1. Environmental Comfort Score

Each road segment is assigned a comfort score based on five normalized environmental features:

\[
S = 0.35(1-LST) + 0.25(NDVI)
\]

\[
+ 0.20(1-PM) + 0.10(1-Pop) + 0.10(1-Slope)
\]

Where:

- **LST:** Land Surface Temperature
- **NDVI:** Normalized Difference Vegetation Index
- **PM:** Particulate Matter (air pollution)
- **Pop:** Population density
- **Slope:** Terrain slope

The environmental features are min-max normalized before calculating the score.

A higher score indicates a more environmentally comfortable road segment.

### 2. Machine Learning

A Random Forest regression model learns the environmental comfort score using the five geographical features.

The model helps estimate environmental suitability for road segments based on their characteristics.

### 3. Route Optimization

GeoCool generates two alternative routes:

**Shortest Route**

Minimizes the total road network distance.

**Environmentally Optimized Route**

Uses environmental comfort scores to assign a weighted cost to each road segment:

\[
Cost(e) = \frac{Length(e)}{Score(e)+0.01}
\]

The route optimizer then minimizes the cumulative weighted cost using graph-based shortest-path optimization.

This encourages the selection of road segments with higher environmental comfort scores while accounting for route distance.

### 4. Route Comparison

The system compares both routes using:

- Total distance
- Estimated travel time
- Fuel consumption
- Estimated fuel cost
- Average land surface temperature
- Average NDVI

Travel estimates are calculated using user-configurable vehicle parameters.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript |
| Mapping | Leaflet, React Leaflet |
| Backend | Java 17, Spring Boot, Maven |
| Python Engine | Python, Flask |
| Machine Learning | Scikit-learn, NumPy, Pandas |
| Graph Processing | NetworkX, OSMnx |
| Geospatial Data | OpenStreetMap |
| External Data | Open-Meteo |
| Containerization | Docker, Docker Compose |

---

## 📂 Project Structure

```text
GeoCool_Full_Stack/
│
├── backend/
│   ├── python_engine/
│   │   ├── app.py
│   │   ├── config.py
│   │   ├── train_model.py
│   │   ├── requirements.txt
│   │   └── data/
│   │
│   └── src/
│       └── main/
│           └── java/
│               └── com/geocool/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── Dockerfile
│
├── docker-compose.yml
└── README.md
```

---

## ⚙️ Installation & Setup

### Prerequisites

Make sure you have the following installed:

- Java 17 or later
- Maven
- Python 3.11+
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Janhavi1214/GeoCool_Full_Stack.git

cd GeoCool_Full_Stack
```

### 2. Start the Python Optimization Engine

```bash
cd backend/python_engine

pip install -r requirements.txt

python app.py
```

On the first run, the engine downloads the required Nagpur road network from OpenStreetMap and caches it locally.

This initial download may take several minutes.

The Python engine runs on:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/health
```

### 3. Start the Spring Boot Backend

Open a new terminal:

```bash
cd backend

mvn spring-boot:run
```

The Spring Boot application runs on:

```text
http://localhost:8080
```

Make sure the Python service URL is configured correctly in the backend's application properties:

```properties
python.service.url=http://localhost:5000
```

### 4. Start the React Frontend

Open another terminal:

```bash
cd frontend

npm install

npm run dev
```

Open the application in your browser:

```text
http://localhost:5173
```

---

## 🐳 Running with Docker

GeoCool also includes Docker-based deployment configuration for running the frontend, Spring Boot backend, and Python optimization engine as separate services.

Make sure Docker Desktop and Docker Compose are installed.

From the project root, run:

```bash
docker compose up --build
```

The services are configured to communicate through the Docker Compose network.

| Service | Port |
|---|---|
| React Frontend | 3000 |
| Spring Boot Backend | 8080 |
| Python Engine | 5000 |

To stop the containers:

```bash
docker compose down
```

---

## 🔌 API Endpoint

### Get Optimal Routes

**Endpoint:**

```http
POST /api/v1/routes/get-optimal
```

**Request Body:**

```json
{
  "startLat": 21.1458,
  "startLon": 79.0882,
  "endLat": 21.1600,
  "endLon": 79.1000,
  "speedKmh": 60,
  "mileageKmpl": 15,
  "fuelPricePerL": 105
}
```

The start and destination coordinates are required. Vehicle parameters are optional.

### Route History

```http
GET /api/v1/routes/history
```

Retrieves previously generated route information.

---

## 📍 Study Area

The current implementation focuses on **Nagpur, Maharashtra, India**, using Zero Mile as the geographical reference point.

- Reference coordinates: 21.1458° N, 79.0882° E
- Study area: Approximately 20 km around Zero Mile
- Road network: OpenStreetMap

---

## 🔮 Future Enhancements

- Integration of more comprehensive real-time environmental datasets.
- Improved traffic-aware route optimization.
- Support for additional cities and geographical regions.
- Enhanced environmental impact and sustainability analytics.
- Further improvements to model explainability and route recommendations.

---

## 👩‍💻 Author

**Janhavi Vaidya**

Computer Science Engineering Student | Backend & Full-Stack Development

[GitHub](https://github.com/Janhavi1214)

---

*GeoCool — Making urban navigation more environmentally aware, one route at a time. 🌿*
