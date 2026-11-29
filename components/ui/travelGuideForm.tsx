"use client"
import React, { useState } from 'react';
import Image from 'next/image';
import { geocodeCityAction, saveCityGuideAction } from '@/app/actions';
import CityGuide from '../../lib/types/CityGuide';
import { isActionValidationFailure } from '@/lib/actionResult';
import {
  DEFAULT_MAX_UPLOAD_BYTES,
  ALLOWED_IMAGE_MIME_TYPES,
  validateImageDataUrl,
} from '@/lib/uploadValidation';

const TravelGuideForm: React.FC = () => {
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [description, setDescription] = useState('');
  const [highlights, setHighlights] = useState<string[]>(['']);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [error, setError] = useState<string>('');
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showAddButtons, setShowAddButtons] = useState<boolean[]>([true]);
  const [coverImage, setCoverImage] = useState<string | null>(null);


  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    if (file.type === 'image/svg+xml') {
      setError('SVG images are not allowed for security reasons.');
      setCoverImage(null);
      e.target.value = '';
      return;
    }

    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
      setError('Only JPEG, PNG, WebP, and AVIF images are allowed.');
      setCoverImage(null);
      e.target.value = '';
      return;
    }

    if (file.size > DEFAULT_MAX_UPLOAD_BYTES) {
      setError('Image must be 500 KB or smaller.');
      setCoverImage(null);
      e.target.value = '';
      return;
    }

    setError('');
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      if (result) {
        const validation = validateImageDataUrl(result);
        if (!validation.valid) {
          setError(validation.error);
          setCoverImage(null);
          e.target.value = '';
          return;
        }
      }
      setCoverImage(result);
    };
    reader.readAsDataURL(file);
  };

  const handleHighlightChange = (index: number, value: string) => {
    const newHighlights = [...highlights];
    newHighlights[index] = value;
    setHighlights(newHighlights);
  };

  const addHighlight = (index: number) => {
    setHighlights([...highlights, '']);
    const newShowAddButtons = [...showAddButtons];
    newShowAddButtons[index] = false; // Hide the button that was clicked
    newShowAddButtons.push(true); // Add a new button for the new highlight
    setShowAddButtons(newShowAddButtons);
  };

  const removeHighlight = (index: number) => {
    if (highlights.length <= 1) {
      return;
    }
    const newHighlights = highlights.filter((_, i) => i !== index);
    setHighlights(newHighlights);
    const newShowAddButtons = showAddButtons.filter((_, i) => i !== index);
    if (newShowAddButtons.length > 0) {
      newShowAddButtons[newShowAddButtons.length - 1] = true;
    }
    setShowAddButtons(newShowAddButtons);
  };

  const fetchCoordinates = async (cityName: string, countryName: string) => {
    try {
      const result = await geocodeCityAction({ city: cityName, country: countryName });
      if (isActionValidationFailure(result)) {
        setLatitude(null);
        setLongitude(null);
        setError(result.error.message);
      } else if (result.ok) {
        setLatitude(result.data.latitude);
        setLongitude(result.data.longitude);
        setError('');
      } else {
        setLatitude(null);
        setLongitude(null);
        setError('Location not found.');
      }
    } catch (err) {
      setLatitude(null);
      setLongitude(null);
      setError(err instanceof Error ? err.message : 'Failed to fetch coordinates.');
    }
  };

  const handleBlur = () => {
    if (city && country) {
      fetchCoordinates(city, country);
    } else {
      setLatitude(null);
      setLongitude(null);
      setError('');
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSaveFeedback(null);
    const cityGuide: CityGuide = {
      id: 1,
      city: city,
      country: country,
      latlong: [latitude || 0, longitude || 0],
      description: description,
      highlights: highlights,
      coverImage: coverImage || undefined
    };
    saveCityGuideAction(cityGuide)
      .then((result) => setSaveFeedback(
        isActionValidationFailure(result)
          ? { type: 'error', message: result.error.message }
          : { type: 'success', message: 'City guide saved successfully' }
      ))
      .catch(() => setSaveFeedback({ type: 'error', message: 'Failed to save city guide' }));
  };


  return (
    <div className="admin-card">
      <h2>Add a New Travel Guide</h2>
      <form onSubmit={handleSubmit} id="travelGuideForm">
        <div>
          <label htmlFor='city'> City: </label>
          <input
            id="city"
            placeholder="Enter city name"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            onBlur={handleBlur}
          />

        </div>
        <div>
          <label htmlFor="coverImage">Cover Image:</label>
          <input
            id="coverImage"
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="mb-4"
          />
          {coverImage && (
            <div className="mb-4">
              <Image src={coverImage} alt="Cover Preview" width={320} height={180} unoptimized className="max-w-xs h-auto rounded shadow-sm" />
              <button
                type="button"
                data-testid="remove-cover-image"
                onClick={() => setCoverImage(null)}
              >
                Remove cover image
              </button>
            </div>
          )}
        </div>
        <div>
          <label htmlFor='country'> Country: </label>
          <input
            id="country"
            placeholder="Enter country name"
            type="text"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            onBlur={handleBlur}
          />

        </div>
        <div>
          {latitude !== null && longitude !== null && (
            <div>
              <div><i><strong>Location:</strong> {latitude},{longitude}</i></div>
              <p data-testid="geocode-attribution" className="text-xs text-slate-400 mt-1">
                Location data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap</a> contributors
              </p>
            </div>
          )}
          {error && <div className="text-red-500 mb-4">{error}</div>}
        </div>
        <div>
          <label htmlFor='description'> Description: </label>
          <textarea
            id="description"
            placeholder="Enter Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

        </div>
        <div>
          <label>Highlights:</label>
          {highlights.map((highlight, index) => (
            <div key={index} className="highlight-container">
              <input
                placeholder="Add Highlight"
                type="text"
                value={highlight}
                onChange={(e) => handleHighlightChange(index, e.target.value)}
              />
              {highlights.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeHighlight(index)}
                  aria-label={`Remove highlight ${index + 1}`}
                  data-testid={`remove-highlight-${index}`}
                  className="highlight-remove-button"
                >
                  -
                </button>
              )}
              {showAddButtons[index] && (
                <button
                  type="button"
                  onClick={() => addHighlight(index)}
                  className="highlight-button"
                >
                  +
                </button>
              )}
            </div>
          ))}
        </div>
        <button type="submit">
          Submit
        </button>
        {saveFeedback && (
          <div
            role={saveFeedback.type === 'error' ? 'alert' : 'status'}
            className={`${saveFeedback.type === 'error' ? 'text-red-500' : 'text-green-500'} mb-4`}
          >
            {saveFeedback.message}
          </div>
        )}
      </form>
    </div>
  );
};

export default TravelGuideForm;
