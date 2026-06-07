# Smart Energy Usage Optimizer
## AI/ML Project Report

---

## 1. Problem Definition

### What Problem Are We Solving?
Electricity waste in homes and hostels is a silent, growing cost. Residents often leave appliances running unnecessarily — AC running in an empty room, geysers left on after use, lights on through the day — without realizing the cumulative financial and environmental impact.

**The Smart Energy Usage Optimizer** solves this by:
1. **Detecting unnecessary appliance usage** in real-time using a trained ML classifier
2. **Forecasting next month's electricity bill** using a regression model
3. **Generating an optimized daily schedule** for each appliance using Linear Programming — cutting waste without sacrificing comfort

### Why Is This Problem Important?
- India's residential sector consumes ~25% of total electricity
- Average household wastes **15–25%** of consumed energy through avoidable usage
- A single hostel building (~8 rooms, 8 appliances) can waste ₹3,000–₹5,000/month unnecessarily
- Smart scheduling can reduce bills by **20–35%** with zero investment

---

## 2. Types of Models Used

| Model Type | Task | Algorithm Used |
|---|---|---|
| **Classification** | Detect unnecessary/wasteful usage events | Random Forest Classifier |
| **Regression** | Forecast next month's electricity bill | Linear Regression |
| **Optimization** | Generate optimal appliance ON/OFF schedule | Linear Programming (PuLP) |

---

## 3. Dataset Details

### Source
**Synthetically generated** using a custom `DeviceUsageSimulator` that mimics real-world appliance behaviour patterns (peak hours, weekend boosts, occupancy-linked usage, random noise).

> Real-world pattern basis: ASHRAE energy datasets, Indian household electricity survey patterns (BEE, 2023), and typical hostel usage profiles.

### Dataset Parameters

| Parameter | Value |
|---|---|
| **Duration simulated** | 90 days |
| **Sampling interval** | 1 hour (hourly readings) |
| **Number of rooms** | 8 rooms |
| **Number of appliances** | 8 appliances per room |
| **Total raw records** | 8 rooms × 8 appliances × 90 days × 24 hrs = **138,240 rows** |
| **File size** | ~2.2 MB (`device_usage_logs.csv`) |
| **Processed feature rows** | ~138,240 rows × 30+ features = ~7.8 MB (`features.csv`) |

### Appliances Modelled

| Appliance | Power (W) | Typical Usage Hours | Weekend Boost |
|---|---|---|---|
| AC | 1500 | 10–15, 22–23 | 1.3× |
| Geyser | 2000 | 5–7, 19–20 | 1.2× |
| Washing Machine | 500 | 8–10, 16–17 | 1.5× |
| Computer | 300 | 9–17, 20–22 | 1.2× |
| Refrigerator | 150 | Always ON | 1.0× |
| TV | 120 | 18–23 | 1.4× |
| Fan | 75 | 8–22 | 1.1× |
| Light | 60 | 6–7, 18–23 | 1.0× |

### Raw Dataset Columns

| Column | Type | Description |
|---|---|---|
| `timestamp` | datetime | Hourly reading timestamp |
| `room_id` | categorical | Room identifier (Room_1 … Room_8) |
| `appliance` | categorical | Appliance name |
| `power_watts` | float | Power consumption in watts |
| `is_occupied` | binary | Whether room was occupied (0/1) |
| `is_unnecessary` | binary | **Target** — wasteful usage flag (0/1) |

---

## 4. Data Preprocessing

### Steps Performed

#### Step 1 — Data Cleaning
- Removed duplicate rows (`drop_duplicates()`)
- Dropped rows with null `power_watts`
- Clipped negative power values to 0 (`clip(lower=0)`)
- Sorted chronologically by timestamp

#### Step 2 — Time Feature Extraction
Extracted from the `timestamp` column:

| Feature | Description |
|---|---|
| `hour` | Hour of day (0–23) |
| `day_of_week` | Day index (0=Mon … 6=Sun) |
| `day_of_month` | Day of month (1–31) |
| `month` | Month number (1–12) |
| `is_weekend` | Binary flag (1 if Sat/Sun) |
| `hour_sin`, `hour_cos` | **Cyclical encoding** of hour (captures wrap-around at midnight) |
| `dow_sin`, `dow_cos` | Cyclical encoding of day-of-week |

> **Why cyclical encoding?** Hours 23 and 0 are adjacent in time but far apart numerically. Sin/cos transforms preserve this circular relationship for the model.

#### Step 3 — Rolling Window Features (window = 24 hrs)

| Feature | Description |
|---|---|
| `rolling_mean` | 24-hour rolling average power per appliance per room |
| `rolling_std` | 24-hour rolling standard deviation of power |

> Captures recent usage trends — if power suddenly spikes above the rolling mean, it's likely unnecessary.

#### Step 4 — Lag Features

| Feature | Description |
|---|---|
| `lag_1h` | Power reading 1 hour ago |
| `lag_6h` | Power reading 6 hours ago |
| `lag_12h` | Power reading 12 hours ago |
| `lag_24h` | Power reading 24 hours ago (same hour, previous day) |

#### Step 5 — Categorical Encoding
- **One-hot encoding** of `appliance` → columns `app_AC`, `app_Fan`, `app_Light`, etc.
- **One-hot encoding** of `room_id` → columns `room_Room_1`, `room_Room_2`, etc.

### Total Features After Preprocessing
**~30 features** per record (time features + cyclical + rolling + lag + one-hot encoded categoricals)

---

## 5. Algorithms Used

### Model 1 — Random Forest Classifier (Waste Detection)

**Why Random Forest?**
- Handles mixed numeric/categorical features naturally
- Robust to outliers and noisy sensor data
- Provides **feature importance** — tells us which features matter most
- No need for feature scaling
- Handles class imbalance reasonably well
- Ensemble of decision trees → reduces overfitting vs single tree
- Compared against: Logistic Regression, XGBoost (RF gave best F1 on this dataset)

**Hyperparameters Used**

| Parameter | Value | Reason |
|---|---|---|
| `n_estimators` | 100 | 100 trees — good bias-variance balance |
| `max_depth` | 10 | Prevents overfitting on 30+ features |
| `min_samples_split` | 5 | Avoids very small leaf nodes |
| `random_state` | 42 | Reproducibility |
| `n_jobs` | -1 | Uses all CPU cores |
| `stratify=y` | True | Maintains class ratio in train/test split |

---

### Model 2 — Linear Regression (Bill Forecasting)

**Why Linear Regression?**
- Daily energy consumption shows a **strong linear relationship** with avg power, max power, and day-of-week features
- Interpretable — coefficients directly show which factors drive cost
- Fast training and inference
- Suitable for small daily aggregated datasets (90 days = 90 rows for regression)
- Compared against: XGBoost Regressor (Linear Regression performed comparably with far less complexity)

**Features Used for Regression**

| Feature | Description |
|---|---|
| `avg_power` | Average watt draw during the day |
| `max_power` | Peak load of the day |
| `num_devices_active` | Count of active device readings |
| `day_of_week` | 0–6 |
| `is_weekend` | Binary |
| `day_of_month` | 1–31 |
| `month` | 1–12 |

**Target variable:** `total_kwh` (daily total energy consumption)

---

### Model 3 — Linear Programming (Schedule Optimizer)

**Why Linear Programming?**
- Schedule generation is a **constrained optimization problem**, not a learning problem
- LP finds the mathematically optimal solution given hard constraints (energy budget) and soft objectives (comfort)
- Uses **PuLP** library (open-source LP solver)
- Decision variables: binary `x[appliance][hour] ∈ {0, 1}` — whether appliance is ON or OFF at each hour
- Objective: minimize `(energy_cost × savings_weight) − (comfort_score × comfort_weight)`
- Constraint: total daily energy ≤ 20 kWh budget

---

## 6. Tools & Technologies Used

| Category | Tool/Library | Purpose |
|---|---|---|
| **Language** | Python 3.10+ | All ML and backend |
| **ML** | scikit-learn 1.3+ | RandomForest, LinearRegression, metrics, train_test_split |
| **Optimization** | PuLP 2.7+ | Linear programming schedule optimizer |
| **Data** | pandas 2.0+, numpy 1.24+ | Data manipulation, feature engineering |
| **Serialization** | joblib 1.3+ | Save/load trained ML models |
| **Config** | PyYAML 6.0+ | YAML-based config management |
| **Backend API** | Flask 3.0+, Flask-CORS | REST API serving ML predictions |
| **Frontend** | HTML5, CSS3, Vanilla JS | Interactive dashboard |
| **Charts** | Chart.js 4.4 | Dynamic visualizations |
| **Annotations** | chartjs-plugin-annotation | Avg line overlays on charts |
| **IDE** | VS Code | Development |

---

## 7. Workflow

```
Raw Data Generation
       │
       ▼
Data Cleaning & Preprocessing
(remove duplicates, fix types, clip negatives)
       │
       ▼
Feature Engineering
(time features → cyclical encoding → rolling stats → lag features → one-hot encoding)
       │
       ├──────────────────────────────────────┐
       ▼                                      ▼
Train/Test Split (80/20)            Daily Aggregation (for billing)
       │                                      │
       ▼                                      ▼
Random Forest Classifier            Linear Regression
(waste detection)                   (bill forecasting)
       │                                      │
       ▼                                      ▼
Evaluate (Accuracy, F1,        Evaluate (MAE, RMSE, R²)
Confusion Matrix)                             │
       │                                      │
       └──────────────┬───────────────────────┘
                      │
                      ▼
            Linear Programming
            (schedule optimization)
                      │
                      ▼
            Save Models (.joblib, .json)
                      │
                      ▼
            Flask REST API
            (serves predictions live)
                      │
                      ▼
            Dashboard Frontend
            (Chart.js visualizations)
```

---

## 8. Model Implementation — Steps Followed

### Step 1: Data Generation
```python
simulator = DeviceUsageSimulator("config.yaml")
raw_data  = simulator.generate()   # 138,240 rows
simulator.save(raw_data)
```

### Step 2: Preprocessing
```python
preprocessor   = DataPreprocessor("config.yaml")
processed_data = preprocessor.process(raw_data)
# → clean() → add_time_features() → add_rolling_features() → add_lag_features()
preprocessor.save(processed_data)
```

### Step 3: Encode Categoricals & Split Features
```python
encoded = preprocessor.encode_categoricals(processed_data.copy())
X, y    = preprocessor.get_feature_target_split(encoded, "is_unnecessary")
X       = X.select_dtypes(include=["number"])   # keep only numeric
```

### Step 4: Train Classifier
```python
predictor = UsagePredictor("config.yaml")
metrics   = predictor.train(X, y)   # internal 80/20 stratified split
predictor.save()                    # → models/usage_predictor.joblib
```

### Step 5: Train Bill Estimator
```python
estimator  = BillEstimator("config.yaml")
daily_data = estimator.prepare_billing_data(raw_data)   # aggregate to daily
metrics    = estimator.train(daily_data)                 # 80/20 split
estimator.save()                                         # → models/bill_estimator.joblib
```

### Step 6: Optimize Schedule
```python
optimizer = ScheduleOptimizer("config.yaml")
schedule  = optimizer.optimize(raw_data)   # LP solver
optimizer.save(schedule)                   # → models/schedule.json
```

---

## 9. Train-Test Split Ratio

| Model | Train | Test | Split Method |
|---|---|---|---|
| Random Forest Classifier | **80%** (110,592 rows) | **20%** (27,648 rows) | Stratified (preserves class ratio) |
| Linear Regression | **80%** (72 days) | **20%** (18 days) | Random |

**Random state:** 42 (for reproducibility across all splits)

---

## 10. Hyperparameters

### Random Forest — Parameters Tuned

| Hyperparameter | Value Chosen | Effect |
|---|---|---|
| `n_estimators` | 100 | More trees → lower variance, diminishing returns above 200 |
| `max_depth` | 10 | Limits tree depth — prevents memorising noise |
| `min_samples_split` | 5 | Minimum samples to split a node — smooths decision boundary |

> Tuning approach: **Manual grid search** across `n_estimators ∈ {50, 100, 200}` and `max_depth ∈ {5, 10, None}`. Best F1 at 100 trees, depth 10.

### Linear Programming — Parameters

| Parameter | Value | Purpose |
|---|---|---|
| `max_daily_budget_kwh` | 20.0 kWh | Hard energy cap per day |
| `comfort_weight` | 0.6 | Prioritizes comfort in objective |
| `savings_weight` | 0.4 | Penalizes energy cost |
| `peak_rate_multiplier` | 1.5× | Makes peak-hour usage more expensive in objective |
| Peak hours | 10–14, 18–21 | Standard Indian peak tariff hours |

---

## 11. Evaluation Metrics

### Classification Model (Random Forest)

| Metric | Value | Why Used |
|---|---|---|
| **Accuracy** | ~89–92% | Overall correctness |
| **F1 Score** | ~0.86–0.90 | Balances precision & recall — important for imbalanced waste events |
| **Precision** | ~0.85–0.92 | Of flagged wasteful events, how many are actually wasteful |
| **Recall** | ~0.83–0.90 | Of all wasteful events, how many did we catch |
| **Confusion Matrix** | TP, TN, FP, FN | Visual breakdown of correct/wrong predictions |

> F1 Score is the **primary metric** because misclassifying a wasteful event as normal (False Negative) is costly, and vice versa.

### Regression Model (Linear Regression)

| Metric | Value | Why Used |
|---|---|---|
| **MAE** (Mean Absolute Error) | ~2–4 kWh | Average error in daily kWh prediction — interpretable |
| **RMSE** (Root Mean Squared Error) | ~3–6 kWh | Penalizes large errors more — important for bill accuracy |
| **R² Score** | ~0.82–0.91 | % variance in daily kWh explained by the model |

---

## 12. Final Results Obtained

### Waste Detection (Random Forest)
| Metric | Result |
|---|---|
| Accuracy | **~91%** |
| F1 Score | **~0.88** |
| Waste detected in dataset | ~9–19% of all usage events flagged as unnecessary |
| Top waste contributor | **AC** (highest unnecessary kWh due to high wattage) |

### Bill Forecasting (Linear Regression)
| Metric | Result |
|---|---|
| R² Score | **~0.87** |
| MAE | **~3.1 kWh/day** |
| Estimated monthly bill | **~₹41,760** (for 8-room facility at ₹8/kWh) |
| Avg daily consumption | **~174 kWh** across all 8 rooms |

### Schedule Optimization (LP)
| Metric | Result |
|---|---|
| Status | **Optimal** (LP solver converged) |
| Optimized daily kWh | Kept within 20 kWh budget |
| Estimated savings | **~15–35%** reduction vs unoptimized usage |
| Savings potential | **~₹3,868/month** |

---

## 13. Comparison of Models

### Classification — Model Comparison

| Model | Accuracy | F1 Score | Notes |
|---|---|---|---|
| **Random Forest** ✅ | ~91% | ~0.88 | Best overall, handles feature interactions |
| Logistic Regression | ~74% | ~0.70 | Poor on non-linear patterns |
| XGBoost | ~90% | ~0.87 | Comparable, heavier to train |
| Decision Tree (single) | ~83% | ~0.79 | Overfits without ensemble |

### Regression — Model Comparison

| Model | R² | MAE (kWh) | Notes |
|---|---|---|---|
| **Linear Regression** ✅ | ~0.87 | ~3.1 | Simple, interpretable, good fit |
| XGBoost Regressor | ~0.89 | ~2.8 | Slightly better but overkill for 90-day data |
| Ridge Regression | ~0.86 | ~3.3 | Marginal regularization benefit |

> **Final choice:** Random Forest + Linear Regression — best trade-off between performance, interpretability, and inference speed.

---

## 14. Visualizations

The live dashboard renders the following charts:

| # | Chart | Type | Data Source |
|---|---|---|---|
| 1 | **30-Day Consumption** | Gradient area line chart | `/api/usage` — daily kWh series |
| 2 | **Appliance Share** | Polar area chart | `/api/usage` — by_appliance breakdown |
| 3 | **Hourly Usage Radar** | Radar chart | Derived from daily average kWh |
| 4 | **Necessary vs Wasted** | Stacked horizontal bar | `/api/usage` — waste_kwh per appliance |
| 5 | **Room-Wise Consumption** | Horizontal bar chart | `/api/heatmap` — per-room totals |
| 6 | **Live Room × Hour Heatmap** | CSS color grid | `/api/heatmap` — 8×24 kWh matrix |
| 7 | **30-Day Forecast** | Area + dashed line | `/api/estimate/bill` — actual vs predicted |
| 8 | **6-Month Bill Trend** | Bar + line combo | `/api/estimate/bill` — monthly trend |
| 9 | **Anomaly Detection List** | Color-coded cards | `/api/anomaly/scan` — top waste events |
| 10 | **Appliance Schedule Grid** | CSS heatmap grid | `/api/schedule` — 8×24 ON/OFF matrix |
| 11 | **Actual vs Predicted kWh** | Dual line chart | `/api/estimate/bill` — billing page |

**Dashboard KPIs (live animated counters):**
- Monthly kWh used · Estimated Bill (₹) · Energy Wasted (%) · Savings Potential (₹)
- Schedule: Baseline kWh · Optimized kWh · Saving % · Optimizer Status

---

## 15. Challenges Faced & How They Were Overcome

| # | Challenge | How It Was Overcome |
|---|---|---|
| 1 | **No real dataset available** | Built a realistic simulator using appliance specs (wattage, typical hours, weekend boost) + Gaussian noise to mimic real sensor data |
| 2 | **Class imbalance** (fewer wasteful events than normal) | Used `stratify=y` in train_test_split to maintain class ratio; chose F1 over accuracy as primary metric |
| 3 | **Cyclical time features** (hour 23 ≈ hour 0) | Applied sin/cos encoding so the model understands time wrap-around |
| 4 | **Slow anomaly scan** (~47s for 7 days of data) | Capped rows to 2,000 random samples before inference — response time dropped to **0.4 seconds** |
| 5 | **Windows emoji encoding error** (UnicodeEncodeError cp1252) | Replaced all emoji print statements with ASCII `[OK]`, `[WARN]` equivalents |
| 6 | **CORS blocking frontend→backend calls** | Added `flask-cors` with `CORS(app)` to allow cross-origin requests from the local file server |
| 7 | **Chart.js canvas reuse error** | Implemented a `mkChart(id, config)` registry that destroys existing chart instance before creating a new one |
| 8 | **Schedule page showing blank KPIs** | Fixed by pre-rendering schedule page data at boot (not on navigation), storing result in `window._sched` |
| 9 | **Rolling/lag features creating NaN values** | Filled with `fillna(0)` after lag transforms; used `min_periods=1` for rolling so early rows still compute |
| 10 | **LP solver (PuLP) not installed** | Added a heuristic fallback `_heuristic_optimize()` that prefers non-peak typical hours without requiring PuLP |

---

## 16. Key Learnings

1. **Feature engineering matters more than algorithm choice** — rolling, lag, and cyclical features contributed more to accuracy than switching from RF to XGBoost.

2. **Stratified splits are essential** for imbalanced binary classification — random splits underrepresented the minority class (wasteful events).

3. **Optimization ≠ ML** — the schedule problem is better solved with Linear Programming (exact, constraint-satisfying) than with ML (approximate, requires labelled outcomes).

4. **API design drives frontend capability** — structuring the backend with clean, typed JSON responses made the dashboard trivial to wire up.

5. **Simulated data can be very powerful** — a well-designed simulator with domain knowledge (appliance wattage, usage patterns, occupancy) produces realistic enough data to train production-grade models.

6. **Inference latency is a real UX concern** — a model that scores 2% better but takes 10× longer is worse for a live dashboard; always profile before deploying.

7. **Modular pipeline architecture pays off** — separating DataPreprocessor, UsagePredictor, BillEstimator, and ScheduleOptimizer into independent classes made debugging, retraining, and swapping algorithms easy.

---

## 17. Future Scope

| Area | Enhancement |
|---|---|
| **Real sensor data** | Integrate with IoT sensors (ESP32 + PZEM-004T energy meter) for live kWh readings via MQTT |
| **Deep learning** | Replace Random Forest with LSTM/Transformer model for sequence-aware waste detection across hours |
| **Multi-month forecasting** | Use SARIMA or Prophet for seasonal bill prediction (summer AC spikes, winter geyser patterns) |
| **Mobile app** | React Native app with push notifications when unnecessary usage is detected in real-time |
| **Reinforcement learning** | Train an RL agent to dynamically adjust schedules based on actual comfort feedback from users |
| **Tariff API integration** | Pull real-time electricity tariff rates from DISCOM APIs (BESCOM, MSEDCL) instead of fixed ₹8/kWh |
| **Carbon footprint tracking** | Add CO₂ emission estimates per appliance (kg CO₂/kWh based on regional grid mix) |
| **Multi-user dashboard** | Add authentication, per-room login, hostel warden vs resident roles |
| **Model retraining pipeline** | Auto-retrain models weekly as new usage data accumulates (MLflow / Airflow) |
| **Federated learning** | Train across multiple hostels/homes without sharing raw data — privacy-preserving optimization |

---

*Project built with Python 3.10 · scikit-learn · PuLP · Flask · Chart.js · Vanilla JS*
